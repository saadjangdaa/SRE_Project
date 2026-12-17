"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Reply = { understood: boolean; reply: string; service_ids: string[]; service_names: string[]; date: string | null; time: string | null };

export default function ChatBooking({ shops }: { shops: { id: string; name: string }[] }) {
  const router = useRouter();
  const [shop, setShop] = useState("");
  const [text, setText] = useState("");
  const [res, setRes] = useState<Reply | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true); setErr(""); setRes(null);
    const r = await fetch("/api/ai/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: text, shop_id: shop }) });
    const j = await r.json();
    setBusy(false);
    if (!r.ok) return setErr(j.error ?? "Failed");
    setRes(j);
  }
  function review() {
    const q = new URLSearchParams({ services: res!.service_ids.join(",") });
    if (res!.date) q.set("date", res!.date);
    if (res!.time) q.set("time", res!.time);
    router.push(`/customer/shop/${shop}?${q}`);
  }
  return (
    <div className="space-y-4">
      <div className="card space-y-3">
        <div><label className="label">Barber</label>
          <select className="input" value={shop} onChange={(e) => setShop(e.target.value)}><option value="">Choose a barber…</option>{shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div><label className="label">What do you need?</label><input className="input" maxLength={300} placeholder="kal shaam ko beard trim chahiye" value={text} onChange={(e) => setText(e.target.value)} /></div>
        <button className="btn-primary" disabled={busy || !shop || text.length < 2} onClick={send}>{busy ? "Reading…" : "Send"}</button>
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      </div>
      {res && (
        <div className="card space-y-2">
          <p>{res.reply}</p>
          {res.understood ? (<>
            <p className="text-sm text-slate-600">Services: {res.service_names.join(", ")} · Date: {res.date ?? "choose on next screen"} · Time: {res.time ?? "choose on next screen"}</p>
            <button className="btn-primary" onClick={review}>Review and confirm</button>
            <p className="text-xs text-slate-400">Nothing is booked until you press “Send request” on the next screen.</p>
          </>) : <p className="text-sm text-slate-500">I could not match that to this barber’s services. Try rephrasing.</p>}
        </div>
      )}
    </div>
  );
}
