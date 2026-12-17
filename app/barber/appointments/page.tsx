import BarberRequestCard, { type BarberAppt } from "@/components/BarberRequestCard";
import LiveRefresh from "@/components/LiveRefresh";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase, user } = await requireUser("barber");
  const { data: shop } = await supabase.from("barber_shops").select("id").eq("owner_id", user.id).maybeSingle();
  if (!shop) return <p>Create your shop first.</p>;
  const { data } = await supabase.from("appointments")
    .select("id,start_time,status,total_price,profiles(full_name,phone),appointment_services(service_name)")
    .eq("shop_id", shop.id).neq("status", "pending").order("start_time", { ascending: false }).limit(100);
  return (
    <>
      <LiveRefresh />
      <h1 className="text-2xl font-bold">Schedule</h1>
      <div className="space-y-3">{((data ?? []) as unknown as BarberAppt[]).map((a) => <BarberRequestCard key={a.id} a={a} />)}</div>
    </>
  );
}
