import AdminPanel from "@/components/AdminPanel";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase } = await requireUser("admin");
  const [{ data: stats }, { data: pending }, { data: users }, { data: reported }] = await Promise.all([
    supabase.rpc("admin_dashboard_stats"),
    supabase.from("barber_shops").select("id,name,address").eq("approval_status", "pending"),
    supabase.from("profiles").select("id,full_name,role,status").order("created_at", { ascending: false }).limit(50),
    supabase.from("reviews").select("id,rating,comment,reviewer_name").eq("reported", true),
  ]);
  const s = (stats ?? {}) as Record<string, unknown>;
  const cards: [string, unknown][] = [["Customers", s.customers], ["Barbers", s.barbers], ["Shops pending", s.shops_pending], ["Shops approved", s.shops_approved]];
  return (
    <>
      <h1 className="text-2xl font-bold">Admin dashboard</h1>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{cards.map(([k, v]) => <div key={k} className="card"><p className="text-xs text-slate-500">{k}</p><p className="text-2xl font-bold">{String(v ?? 0)}</p></div>)}</div>
      <AdminPanel pending={pending ?? []} users={users ?? []} reported={reported ?? []} />
    </>
  );
}
