import ChatBooking from "@/components/ChatBooking";
import { requireUser } from "@/lib/session";

export default async function Page() {
  const { supabase } = await requireUser("customer");
  const { data } = await supabase.from("barber_shops").select("id,name").eq("approval_status", "approved").eq("is_active", true).order("name");
  return (<><h1 className="text-2xl font-bold">AI Chat Booking</h1><ChatBooking shops={data ?? []} /></>);
}
