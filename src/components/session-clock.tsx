"use client";

import { useEffect, useState } from "react";
import { countdown, marketSession } from "@/lib/session";
import { cn } from "@/lib/utils";

/** Live US session state with a countdown to the next open. Client-only: it depends on the viewer's clock. */
export function SessionClock({ className }: { className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 30_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return null;
  const s = marketSession(now);
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium", s.open ? "text-pulse" : "text-warn", className)}>
      <span className={cn("size-1.5 rounded-full", s.open ? "bg-pulse" : "bg-warn")} aria-hidden />
      {s.label}
      {!s.open && <span className="font-normal text-muted-foreground">· opens in {countdown(s.nextOpen, now)}</span>}
    </span>
  );
}
