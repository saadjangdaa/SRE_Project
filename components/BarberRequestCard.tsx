"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import StatusBadge from "@/components/StatusBadge";
import { fmtDateTime, fmtPKR } from "@/lib/format";

export type BarberAppt = {
  id: string; start_time: string; status: string; total_price: number;
  profiles: { full_name: string; phone: string | null } | null; appointment_services: { service_name: string }[];
};

export default function BarberRequestCard({ a }: { a: BarberAppt }) {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const supabase = createClient();

  async function respond(accept: boolean) {
    const reason = accept ? undefined : prompt("Reason (optional)") ?? undefined;
    const { error } = await supabase.rpc("respond_to_appointment", { p_id: a.id, p_accept: accept, p_reason: reason });
    if (error) setMsg(error.message); else router.refresh();
  }
  async function close(outcome: "completed" | "no_show") {
    const { error } = await supabase.rpc("complete_appointment", { p_id: a.id, p_outcome: outcome });
    if (error) setMsg(error.message); else router.refresh();
  }
  async function cancel() {
    if (!confirm("Cancel this accepted appointment?")) return;
    const { error } = await supabase.rpc("cancel_appointment", { p_id: a.id });
    if (error) setMsg(error.message); else router.refresh();
  }
  const started = new Date(a.start_time) <= new Date();
  return (
    <div className="card space-y-2">
      <div className="flex items-center justify-between"><b>{a.profiles?.full_name ?? "Customer"}</b><StatusBadge status={a.status} /></div>
      <p className="text-sm text-slate-600">{fmtDateTime(a.start_time)} · {a.appointment_services.map((s) => s.service_name).join(", ")} · {fmtPKR(a.total_price)}</p>
      {a.profiles?.phone && <p className="text-xs text-slate-500">{a.profiles.phone}</p>}
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <div className="flex flex-wrap gap-2">
        {a.status === "pending" && (<><button className="btn-primary !py-1" onClick={() => respond(true)}>Accept</button><button className="btn-danger !py-1" onClick={() => respond(false)}>Reject</button></>)}
        {a.status === "accepted" && (<>
          {started && <><button className="btn-primary !py-1" onClick={() => close("completed")}>Mark completed</button><button className="btn-ghost !py-1" onClick={() => close("no_show")}>No-show</button></>}
          <button className="btn-ghost !py-1" onClick={cancel}>Cancel</button></>)}
      </div>
    </div>
  );
}
