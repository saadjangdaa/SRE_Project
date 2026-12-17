import ShopManager from "@/components/ShopManager";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase, user } = await requireUser("barber");
  const { data: s } = await supabase.from("barber_shops").select("*").eq("owner_id", user.id).maybeSingle();
  let shop = null, services: { id: string; name: string; price: number; duration_min: number }[] = [], hours: { day_of_week: number; open_time: string; close_time: string }[] = [];
  if (s) {
    const { data: pt } = await supabase.rpc("shop_coords", { p_shop: s.id });
    shop = { ...s, lat: pt?.[0]?.lat ?? null, lng: pt?.[0]?.lng ?? null };
    [services, hours] = await Promise.all([
      supabase.from("services").select("id,name,price,duration_min").eq("shop_id", s.id).eq("is_active", true).then((r) => r.data ?? []),
      supabase.from("working_hours").select("day_of_week,open_time,close_time").eq("shop_id", s.id).then((r) => r.data ?? []),
    ]);
  }
  return (<><h1 className="text-2xl font-bold">My shop</h1><ShopManager ownerId={user.id} shop={shop} services={services} hours={hours} /></>);
}
