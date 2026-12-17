import Link from "next/link";
import { logout } from "@/app/auth/actions";
import NotificationBell from "@/components/NotificationBell";

const LINKS = {
  customer: [["/customer", "Find barbers"], ["/customer/appointments", "My appointments"], ["/customer/style", "AI Style"], ["/customer/chat", "AI Booking"]],
  barber: [["/barber", "Requests"], ["/barber/appointments", "Schedule"], ["/barber/shop", "My shop"]],
  admin: [["/admin", "Dashboard"]],
} as const;

export default function NavBar({ role, name, userId }: { role: keyof typeof LINKS; name: string; userId: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-4 py-3">
        <span className="font-bold text-teal-800">Trimly AI</span>
        <nav className="flex flex-1 flex-wrap gap-4 text-sm">
          {LINKS[role].map(([href, label]) => <Link key={href} href={href} className="text-slate-600 hover:text-teal-700">{label}</Link>)}
        </nav>
        <NotificationBell userId={userId} />
        <span className="text-sm text-slate-500">{name}</span>
        <form action={logout}><button className="btn-ghost !py-1">Log out</button></form>
      </div>
    </header>
  );
}
