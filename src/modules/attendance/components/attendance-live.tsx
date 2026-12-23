"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AttendanceLive({ topic, compact = false }: { topic: string | null; compact?: boolean }) {
  const router = useRouter();
  const [connectedTopic, setConnectedTopic] = useState<string | null>(null);

  useEffect(() => {
    let disposed = false;
    let pending: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      if (disposed || pending || document.visibilityState !== "visible") return;
      pending = setTimeout(() => {
        pending = undefined;
        if (!disposed && document.visibilityState === "visible") router.refresh();
      }, 1500);
    };

    const poll = setInterval(refresh, 45_000);
    document.addEventListener("visibilitychange", refresh);
    let leave: (() => void) | undefined;
    async function connect() {
      if (!topic) return;
      const supabase = createSupabaseBrowserClient();
      await supabase.realtime.setAuth();
      if (disposed) return;
      const channel = supabase.channel(topic, { config: { private: true } });
      channel.on("broadcast", { event: "changed" }, refresh).subscribe((status) => {
        if (disposed) return;
        setConnectedTopic(status === "SUBSCRIBED" ? topic : null);
        if (status === "SUBSCRIBED") refresh();
      });
      leave = () => { void supabase.removeChannel(channel); };
    }
    void connect().catch(() => { if (!disposed) setConnectedTopic(null); });

    return () => {
      disposed = true;
      clearInterval(poll);
      clearTimeout(pending);
      document.removeEventListener("visibilitychange", refresh);
      leave?.();
    };
  }, [router, topic]);

  const live = Boolean(topic && connectedTopic === topic);
  if (compact) return live ? <span role="status" className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-semibold text-green-800 dark:bg-green-950 dark:text-green-200">Live</span> : null;
  return <p className="text-xs text-muted-foreground">
    {live ? "Live attendance updates" : "Attendance refreshes periodically"}
  </p>;
}
