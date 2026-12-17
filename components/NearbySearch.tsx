"use client";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Star, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fmtPKR } from "@/lib/format";
import type { MapShop } from "@/components/BarberMap";

const BarberMap = dynamic(() => import("@/components/BarberMap"), { ssr: false, loading: () => <div className="h-72 animate-pulse rounded-xl bg-slate-200" /> });

type Shop = { id: string; name: string; address: string; avg_rating: number; review_count: number; min_price: number | null; distance_km: number; lat: number; lng: number };
const KARACHI: [number, number] = [24.8607, 67.0011];

export default function NearbySearch() {
  const router = useRouter();
  const [pos, setPos] = useState<[number, number]>(KARACHI);
  const [radius, setRadius] = useState(5);
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState("");
  const [service, setService] = useState("");
  const [shops, setShops] = useState<Shop[] | null>(null);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  async function search(p: [number, number] = pos) {
    setLoading(true); setMsg("");
    const { data, error } = await createClient().rpc("nearby_barbers", {
      p_lat: p[0], p_lng: p[1], p_radius_km: radius, p_min_rating: minRating,
      p_max_price: maxPrice ? Number(maxPrice) : undefined, p_service: service || undefined,
    });
    setLoading(false);
    if (error) return setMsg(error.message);
    setShops(data as Shop[]);
  }
  function locate() {
    if (!navigator.geolocation) return setMsg("Location is not supported; showing Karachi centre.");
    navigator.geolocation.getCurrentPosition(
      (g) => { const p: [number, number] = [g.coords.latitude, g.coords.longitude]; setPos(p); search(p); },
      () => { setMsg("Location denied. Using Karachi centre."); search(KARACHI); }
    );
  }
  const open = (id: string) => router.push(`/customer/shop/${id}`);

  return (
    <div className="space-y-4">
      <div className="card grid gap-3 sm:grid-cols-5">
        <div><label className="label">Radius (km)</label><input type="number" min={1} max={20} value={radius} onChange={(e) => setRadius(+e.target.value)} className="input" /></div>
        <div><label className="label">Min rating</label><input type="number" min={0} max={5} step={0.5} value={minRating} onChange={(e) => setMinRating(+e.target.value)} className="input" /></div>
        <div><label className="label">Max price</label><input type="number" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="input" placeholder="PKR" /></div>
        <div><label className="label">Service</label><input value={service} onChange={(e) => setService(e.target.value)} className="input" placeholder="beard, haircut…" /></div>
        <div className="flex items-end gap-2"><button className="btn-primary flex-1" onClick={locate} disabled={loading}><MapPin size={16} className="mr-1" />{loading ? "…" : "Near me"}</button></div>
      </div>
      {msg && <p className="text-sm text-amber-700">{msg}</p>}
      {shops && (
        <>
          <BarberMap center={pos} shops={shops as MapShop[]} onPick={open} />
          {shops.length === 0 && <p className="text-slate-500">No barbers found. Try a bigger radius.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {shops.map((s) => (
              <button key={s.id} onClick={() => open(s.id)} className="card text-left hover:border-teal-600">
                <div className="flex justify-between"><b>{s.name}</b><span className="text-sm text-slate-500">{s.distance_km} km</span></div>
                <p className="text-sm text-slate-600">{s.address}</p>
                <p className="mt-1 flex items-center gap-1 text-sm"><Star size={14} className="text-amber-500" />{s.review_count ? s.avg_rating : "New"} · from {s.min_price ? fmtPKR(s.min_price) : "—"}</p>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
