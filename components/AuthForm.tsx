"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { login, signup, type AuthState } from "@/app/auth/actions";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(mode === "login" ? login : signup, undefined);
  const confirmed = useSearchParams().get("confirmed");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <form action={action} className="card space-y-4">
        <h1 className="text-2xl font-bold text-teal-800">{mode === "login" ? "Log in" : "Create account"}</h1>
        {mode === "signup" && (
          <>
            <div><label className="label">Full name</label><input name="full_name" required className="input" /></div>
            <div><label className="label">Phone (optional)</label><input name="phone" placeholder="03001234567" className="input" /></div>
            <div>
              <label className="label">I am a</label>
              <select name="role" className="input" defaultValue="customer">
                <option value="customer">Customer</option>
                <option value="barber">Barber</option>
              </select>
            </div>
          </>
        )}
        <div><label className="label">Email</label><input name="email" type="email" required className="input" /></div>
        <div><label className="label">Password</label><input name="password" type="password" required minLength={8} className="input" /></div>
        {confirmed && mode === "login" && <p className="text-sm text-emerald-700">Email confirmed. Please log in.</p>}
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        <button className="btn-primary w-full" disabled={pending}>{pending ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}</button>
        <p className="text-center text-sm text-slate-600">
          {mode === "login" ? <>No account? <Link className="text-teal-700 underline" href="/signup">Sign up</Link></> : <>Already registered? <Link className="text-teal-700 underline" href="/login">Log in</Link></>}
        </p>
      </form>
    </main>
  );
}
