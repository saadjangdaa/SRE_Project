"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { fmtPKR } from "@/lib/format";

type Shop = { id: string; name: string; description: string | null; address: string; phone: string | null; approval_status: string; is_active: boolean; lat: number | null; lng: number | null } | null;
type Svc = { id: string; name: string; price: number; duration_min: number };
type Hours = { day_of_week: number; open_time: string; close_time: string };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function ShopManager({ ownerId, shop, services, hours }: { ownerId: string; shop: Shop; services: Svc[]; hours: Hours[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [msg, setMsg] = useState("");
  const [lat, setLat] = useState(shop?.lat?.toString() ?? "");
  const [lng, setLng] = useState(shop?.lng?.toString() ?? "");
  const [week, setWeek] = useState(() => DAYS.map((_, d) => {
    const h = hours.find((x) => x.day_of_week === d);
    return { on: !!h, open: h?.open_time.slice(0, 5) ?? "10:00", close: h?.close_time.slice(0, 5) ?? "20:00" };
  }));

  const done = (error: { message: string } | null) => { if (error) setMsg(error.message); else { setMsg(""); router.refresh(); } };

  function locate() {
    navigator.geolocation?.getCurrentPosition((g) => { setLat(g.coords.latitude.toFixed(6)); setLng(g.coords.longitude.toFixed(6)); }, () => setMsg("Could not read your location; type it in."));
  }
  async function saveShop(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (!lat || !lng) return setMsg("Set the shop location first");
    const row = {
      name: String(f.get("name")), address: String(f.get("address")), phone: String(f.get("phone") || "") || null,
      description: String(f.get("description") || "") || null, location: `SRID=4326;POINT(${Number(lng)} ${Number(lat)})` as unknown as string,
    };
    done((shop ? await supabase.from("barber_shops").update(row).eq("id", shop.id) : await supabase.from("barber_shops").insert({ ...row, owner_id: ownerId })).error);
  }
  async function addService(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    done((await supabase.from("services").insert({ shop_id: shop!.id, name: String(f.get("name")), price: Number(f.get("price")), duration_min: Number(f.get("duration")) })).error);
    e.currentTarget.reset();
  }
  async function saveHours() {
    const rows = week.map((w, d) => ({ shop_id: shop!.id, day_of_week: d, open_time: w.open, close_time: w.close, on: w.on }));
    const del = await supabase.from("working_hours").delete().eq("shop_id", shop!.id);
    if (del.error) return setMsg(del.error.message);
    const ins = rows.filter((r) => r.on).map(({ on: _on, ...r }) => r);
    done(ins.length ? (await supabase.from("working_hours").insert(ins)).error : null);
  }

  return (
    <div className="space-y-6">
      {msg && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
      <form onSubmit={saveShop} className="card space-y-3">
        <h2 className="font-semibold">Shop details {shop && <span className="text-xs font-normal text-slate-500">({shop.approval_status})</span>}</h2>
        <div><label className="label">Shop name</label><input name="name" required defaultValue={shop?.name} className="input" /></div>
        <div><label className="label">Address</label><input name="address" required defaultValue={shop?.address} className="input" /></div>
        <div><label className="label">Phone</label><input name="phone" defaultValue={shop?.phone ?? ""} className="input" /></div>
        <div><label className="label">Description</label><textarea name="description" defaultValue={shop?.description ?? ""} className="input" /></div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Latitude</label><input value={lat} onChange={(e) => setLat(e.target.value)} className="input" /></div>
          <div><label className="label">Longitude</label><input value={lng} onChange={(e) => setLng(e.target.value)} className="input" /></div>
          <div className="flex items-end"><button type="button" className="btn-ghost w-full" onClick={locate}>Use my location</button></div>
        </div>
        <button className="btn-primary">{shop ? "Save changes" : "Create shop"}</button>
      </form>

      {shop && (<>
        <section className="card space-y-3">
          <h2 className="font-semibold">Services</h2>
          {services.map((s) => (
            <div key={s.id} className="flex items-center justify-between text-sm">
              <span>{s.name} · {fmtPKR(s.price)} · {s.duration_min} min</span>
              <button className="text-red-600" onClick={async () => done((await supabase.from("services").update({ is_active: false }).eq("id", s.id)).error)}>Remove</button>
            </div>
          ))}
          <form onSubmit={addService} className="grid gap-2 sm:grid-cols-4">
            <input name="name" required placeholder="Service name" className="input" />
            <input name="price" type="number" min={0} required placeholder="Price" className="input" />
            <input name="duration" type="number" min={5} step={5} required placeholder="Minutes" className="input" />
            <button className="btn-primary">Add</button>
          </form>
        </section>
        <section className="card space-y-2">
          <h2 className="font-semibold">Working hours</h2>
          {week.map((w, d) => (
            <div key={d} className="flex items-center gap-3 text-sm">
              <label className="flex w-32 items-center gap-2"><input type="checkbox" checked={w.on} onChange={(e) => setWeek(week.map((x, i) => i === d ? { ...x, on: e.target.checked } : x))} />{DAYS[d]}</label>
              <input type="time" disabled={!w.on} value={w.open} onChange={(e) => setWeek(week.map((x, i) => i === d ? { ...x, open: e.target.value } : x))} className="input max-w-32" />
              <input type="time" disabled={!w.on} value={w.close} onChange={(e) => setWeek(week.map((x, i) => i === d ? { ...x, close: e.target.value } : x))} className="input max-w-32" />
            </div>
          ))}
          <button className="btn-primary" onClick={saveHours}>Save hours</button>
        </section>
      </>)}
    </div>
  );
}
