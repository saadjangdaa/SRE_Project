"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { home, type Role } from "@/lib/session";

const creds = z.object({ email: z.email(), password: z.string().min(8, "Password must be at least 8 characters") });

export type AuthState = { error?: string } | undefined;

export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = creds.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Invalid email or password" };
  const { data: profile } = await supabase.from("profiles").select("role,status").eq("id", data.user.id).single();
  if (profile?.status === "suspended") { await supabase.auth.signOut(); return { error: "Your account is suspended" }; }
  redirect(home((profile?.role ?? "customer") as Role));
}

export async function signup(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = creds.extend({
    full_name: z.string().min(2, "Enter your name"),
    phone: z.string().regex(/^(\+92|0)3\d{9}$/, "Phone must look like 03001234567").optional().or(z.literal("")),
    role: z.enum(["customer", "barber"]),
  }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email, password, full_name, phone, role } = parsed.data;
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${origin}/auth/callback`, data: { full_name, phone, role } } });
  if (error) return { error: error.message };
  if (!data.session) return { error: "Account created. Check your email to confirm, then log in." };
  redirect(home(role));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
