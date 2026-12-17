"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import StatusBadge from "@/components/StatusBadge";
import { fmtDateTime, fmtPKR } from "@/lib/format";

export type CustAppt = {
  id: string; shop_id: string; start_time: string; status: string; total_price: number; reason: string | null;
  barber_shops: { name: string } | null; appointment_services: { service_name: string }[]; reviewed: boolean;
};

export default function CustomerAppointmentCard({ a }: { a: CustAppt }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [showReview, setShowReview] = useState(false);

  async function cancel() {
    if (!confirm("Cancel this appointment?")) return;
    const { error } = await createClient().rpc("cancel_appointment", { p_id: a.id });
    if (error) setMsg(error.message); else router.refresh();
  }
  async function review() {
    const { error } = await createClient().from("reviews").insert({ appointment_id: a.id, shop_id: a.shop_id, customer_id: (await createClient().auth.getUser()).data.user!.id, rating, comment: comment || null });
    if (error) setMsg(error.message); else { setShowReview(false); router.refresh(); }
  }
  return (
    <div className="card space-y-2">
      <div className="flex items-center justify-between"><b>{a.barber_shops?.name}</b><StatusBadge status={a.status} /></div>
      <p className="text-sm text-slate-600">{fmtDateTime(a.start_time)} · {a.appointment_services.map((s) => s.service_name).join(", ")} · {fmtPKR(a.total_price)}</p>
      {a.reason && ["rejected", "cancelled", "expired"].includes(a.status) && <p className="text-sm text-slate-500">Reason: {a.reason}</p>}
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <div className="flex gap-2">
        {["pending", "accepted"].includes(a.status) && <button className="btn-ghost !py-1" onClick={cancel}>Cancel</button>}
        {a.status === "completed" && !a.reviewed && <button className="btn-primary !py-1" onClick={() => setShowReview(!showReview)}>Leave a review</button>}
      </div>
      {showReview && (
        <div className="space-y-2 border-t pt-2">
          <select className="input max-w-[8rem]" value={rating} onChange={(e) => setRating(+e.target.value)}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} ★</option>)}</select>
          <textarea className="input" maxLength={500} placeholder="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <button className="btn-primary" onClick={review}>Submit</button>
        </div>
      )}
    </div>
  );
}
