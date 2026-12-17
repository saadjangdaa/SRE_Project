import Link from "next/link";
import BarberRequestCard, { type BarberAppt } from "@/components/BarberRequestCard";
import LiveRefresh from "@/components/LiveRefresh";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase, user } = await requireUser("barber");
  const { data: shop } = await supabase.from("barber_shops").select("id,approval_status").eq("owner_id", user.id).maybeSingle();
  if (!shop) return <div className="card">Set up your shop first. <Link className="text-teal-700 underline" href="/barber/shop">Create shop</Link></div>;
  const { data } = await supabase.from("appointments")
    .select("id,start_time,status,total_price,profiles(full_name,phone),appointment_services(service_name)")
    .eq("shop_id", shop.id).eq("status", "pending").order("start_time");
  return (
    <>
      <LiveRefresh />
      <h1 className="text-2xl font-bold">Incoming requests</h1>
      {shop.approval_status !== "approved" && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Your shop is {shop.approval_status}. Customers can find it once an admin approves it.</p>}
      {(data ?? []).length === 0 && <p className="text-slate-500">No pending requests.</p>}
      <div className="space-y-3">{((data ?? []) as unknown as BarberAppt[]).map((a) => <BarberRequestCard key={a.id} a={a} />)}</div>
    </>
  );
}
