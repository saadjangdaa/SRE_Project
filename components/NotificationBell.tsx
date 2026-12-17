"use client";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { fmtDateTime } from "@/lib/format";

type N = { id: string; message: string; is_read: boolean; created_at: string };

export default function NotificationBell({ userId }: { userId: string }) {
  const [items, setItems] = useState<N[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const load = async () => {
      const { data } = await supabase.from("notifications").select("id,message,is_read,created_at").order("created_at", { ascending: false }).limit(15);
      setItems(data ?? []);
    };
    load();
    const ch = supabase.channel("notif-" + userId)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [userId]);

  const unread = items.filter((i) => !i.is_read).length;
  async function toggle() {
    setOpen(!open);
    if (!open && unread) {
      await createClient().from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
      setItems((x) => x.map((i) => ({ ...i, is_read: true })));
    }
  }
  return (
    <div className="relative">
      <button onClick={toggle} aria-label="Notifications" className="relative rounded-lg p-2 hover:bg-slate-100">
        <Bell size={18} />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 rounded-full bg-red-600 px-1.5 text-[10px] text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-[1000] mt-2 w-72 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
          {items.length === 0 && <p className="p-2 text-sm text-slate-500">No notifications</p>}
          {items.map((i) => (
            <div key={i.id} className="rounded-lg p-2 text-sm hover:bg-slate-50">
              <p>{i.message}</p><p className="text-xs text-slate-400">{fmtDateTime(i.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
