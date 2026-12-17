import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "customer" | "barber" | "admin";

export async function requireUser(role?: Role) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  if (!profile || profile.status === "suspended") redirect("/login?error=suspended");
  if (role && profile.role !== role) redirect(home(profile.role));
  return { supabase, user, profile };
}

export function home(role: Role) {
  return role === "admin" ? "/admin" : role === "barber" ? "/barber" : "/customer";
}
