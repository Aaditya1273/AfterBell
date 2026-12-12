"use client";

import Link from "next/link";
import type { LedgerBasket } from "@/lib/api/ledger";
import { formatAgo } from "@/lib/format";
import { useJson } from "@/lib/use-json";

/** The measured finding, one line, live from the Reopen Ledger (never a hardcoded number). */
export function LedgerLine() {
  const b = useJson<LedgerBasket>("/api/ledger");
  if (!b || !b.live || b.headline.weekendAbsErrorBps == null) return <p className="min-h-12" aria-hidden />;
  const closures = new Set(b.assets.flatMap((a) => a.tokens.flatMap((t) => t.windows.filter((w) => w.kind === "weekend").map((w) => w.reopenAt)))).size;
  return (
    <p className="measure min-h-12 text-[15px] leading-relaxed text-muted-foreground">
      <span className="font-semibold text-foreground">
        Over the last {closures} market closures, tokenized-stock prices missed the next open by a median {(b.headline.weekendAbsErrorBps / 100).toFixed(2)}%.
      </span>{" "}
      <Link href="/ledger" className="font-medium text-action hover:underline">
        Reopen Ledger
      </Link>
      , updated {formatAgo(b.builtAt ?? b.generatedAt)}.
    </p>
  );
}
