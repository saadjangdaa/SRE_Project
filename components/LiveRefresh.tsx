"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

/** Re-fetches server data when appointments change (Supabase Realtime). */
export default function LiveRefresh({ table = "appointments" }: { table?: string }) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase.channel("live-" + table)
      .on("postgres_changes", { event: "*", schema: "public", table }, () => router.refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [router, table]);
  return null;
}
