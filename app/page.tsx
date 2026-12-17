import Link from "next/link";

export default function Landing() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
      <h1 className="text-5xl font-bold text-teal-800">Trimly AI</h1>
      <p className="text-lg text-slate-600">Find a barber near you, book a slot, and let AI suggest your next haircut.</p>
      <div className="flex gap-3">
        <Link href="/signup" className="btn-primary">Get started</Link>
        <Link href="/login" className="btn-ghost">Log in</Link>
      </div>
      <p className="text-xs text-slate-400">DHA Suffa University · Software Requirement Engineering</p>
    </main>
  );
}
