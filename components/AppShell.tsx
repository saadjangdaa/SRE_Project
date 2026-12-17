import NavBar from "@/components/NavBar";
import type { Role } from "@/lib/session";

export default function AppShell({ role, name, userId, children }: { role: Role; name: string; userId: string; children: React.ReactNode }) {
  return (
    <>
      <NavBar role={role} name={name} userId={userId} />
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">{children}</main>
    </>
  );
}
