"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmtPKR, fmtTime, todayPKT } from "@/lib/format";

type Svc = { id: string; name: string; price: number; duration_min: number };

export default function BookingForm({ shopId, services, preselect = [], presetDate, presetTime }: {
  shopId: string; services: Svc[]; preselect?: string[]; presetDate?: string; presetTime?: string;
}) {
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>(preselect);
  const [date, setDate] = useState(presetDate ?? todayPKT());
  const [slots, setSlots] = useState<string[]>([]);
  const [slot, setSlot] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const chosen = useMemo(() => services.filter((s) => picked.includes(s.id)), [services, picked]);
  const duration = chosen.reduce((a, s) => a + s.duration_min, 0);
  const total = chosen.reduce((a, s) => a + Number(s.price), 0);

  useEffect(() => {
    if (!duration) return;
    let live = true;
    createClient().rpc("available_slots", { p_shop_id: shopId, p_date: date, p_duration_min: duration }).then(({ data }) => {
      if (!live) return;
      const list = (data ?? []) as unknown as ({ slot_start: string } | string)[];
      const iso = list.map((x) => (typeof x === "string" ? x : x.slot_start));
      setSlots(iso);
      const match = presetTime ? iso.find((i) => fmtTime(i) === presetTime) : undefined;
      setSlot(match ?? "");
    });
    return () => { live = false; };
  }, [shopId, date, duration, presetTime]);

  async function book() {
    setBusy(true); setMsg("");
    const { error } = await createClient().rpc("create_appointment", { p_shop_id: shopId, p_service_ids: picked, p_start: slot });
    setBusy(false);
    if (error) return setMsg(error.message);
    router.push("/customer/appointments");
  }

  return (
    <div className="card space-y-4">
      <h2 className="font-semibold">Book an appointment</h2>
      <div className="space-y-2">
        {services.map((s) => (
          <label key={s.id} className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
            {s.name} · {fmtPKR(s.price)} · {s.duration_min} min
          </label>
        ))}
      </div>
      <div><label className="label">Date</label><input type="date" min={todayPKT()} value={date} onChange={(e) => setDate(e.target.value)} className="input max-w-xs" /></div>
      {duration > 0 && (
        <div>
          <p className="label">Available times (PKT)</p>
          {(duration ? slots : []).length === 0 ? <p className="text-sm text-slate-500">No free slots on this date.</p> : (
            <div className="flex flex-wrap gap-2">
              {slots.map((s) => <button key={s} onClick={() => setSlot(s)} className={slot === s ? "btn-primary !py-1" : "btn-ghost !py-1"}>{fmtTime(s)}</button>)}
            </div>
          )}
        </div>
      )}
      {slot && <p className="text-sm">Total: <b>{fmtPKR(total)}</b> ({duration} min). Pay cash at the shop.</p>}
      {msg && <p role="alert" className="text-sm text-red-600">{msg}</p>}
      <button className="btn-primary" disabled={!slot || busy} onClick={book}>{busy ? "Sending…" : "Send request"}</button>
    </div>
  );
}
