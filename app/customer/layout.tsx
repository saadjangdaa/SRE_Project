import AppShell from "@/components/AppShell";
import { requireUser } from "@/lib/session";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await requireUser("customer");
  return <AppShell role="customer" name={profile.full_name} userId={user.id}>{children}</AppShell>;
}
