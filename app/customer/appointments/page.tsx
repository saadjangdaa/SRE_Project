import CustomerAppointmentCard, { type CustAppt } from "@/components/CustomerAppointmentCard";
import LiveRefresh from "@/components/LiveRefresh";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase, user } = await requireUser("customer");
  const [{ data }, { data: reviews }] = await Promise.all([
    supabase.from("appointments").select("id,shop_id,start_time,status,total_price,reason,barber_shops(name),appointment_services(service_name)").eq("customer_id", user.id).order("start_time", { ascending: false }),
    supabase.from("reviews").select("appointment_id").eq("customer_id", user.id),
  ]);
  const done = new Set((reviews ?? []).map((r) => r.appointment_id));
  const items = (data ?? []).map((a) => ({ ...a, reviewed: done.has(a.id) })) as unknown as CustAppt[];
  return (
    <>
      <LiveRefresh />
      <h1 className="text-2xl font-bold">My appointments</h1>
      {items.length === 0 && <p className="text-slate-500">No appointments yet.</p>}
      <div className="space-y-3">{items.map((a) => <CustomerAppointmentCard key={a.id} a={a} />)}</div>
    </>
  );
}
