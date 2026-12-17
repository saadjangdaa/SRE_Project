"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Shop = { id: string; name: string; address: string };
type User = { id: string; full_name: string; role: string; status: string };
type Rev = { id: string; rating: number; comment: string | null; reviewer_name: string };

export default function AdminPanel({ pending, users, reported }: { pending: Shop[]; users: User[]; reported: Rev[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [msg, setMsg] = useState("");
  const run = async (p: PromiseLike<{ error: { message: string } | null }>) => { const { error } = await p; if (error) setMsg(error.message); else { setMsg(""); router.refresh(); } };
  return (
    <div className="space-y-6">
      {msg && <p className="text-sm text-red-600">{msg}</p>}
      <section className="card space-y-2"><h2 className="font-semibold">Shops awaiting approval</h2>
        {pending.length === 0 && <p className="text-sm text-slate-500">None</p>}
        {pending.map((s) => (<div key={s.id} className="flex items-center justify-between text-sm"><span>{s.name} — {s.address}</span>
          <span className="flex gap-2"><button className="btn-primary !py-1" onClick={() => run(supabase.from("barber_shops").update({ approval_status: "approved" }).eq("id", s.id))}>Approve</button>
          <button className="btn-danger !py-1" onClick={() => run(supabase.from("barber_shops").update({ approval_status: "rejected" }).eq("id", s.id))}>Reject</button></span></div>))}
      </section>
      <section className="card space-y-2"><h2 className="font-semibold">Reported reviews</h2>
        {reported.length === 0 && <p className="text-sm text-slate-500">None</p>}
        {reported.map((r) => (<div key={r.id} className="flex items-center justify-between text-sm"><span>{r.reviewer_name}: {"★".repeat(r.rating)} {r.comment}</span>
          <button className="btn-danger !py-1" onClick={() => run(supabase.from("reviews").delete().eq("id", r.id))}>Remove</button></div>))}
      </section>
      <section className="card space-y-2"><h2 className="font-semibold">Users</h2>
        {users.map((u) => (<div key={u.id} className="flex items-center justify-between text-sm"><span>{u.full_name || "(no name)"} · {u.role} · {u.status}</span>
          {u.role !== "admin" && <button className="btn-ghost !py-1" onClick={() => run(supabase.from("profiles").update({ status: u.status === "active" ? "suspended" : "active" }).eq("id", u.id))}>{u.status === "active" ? "Suspend" : "Reactivate"}</button>}</div>))}
      </section>
    </div>
  );
}
