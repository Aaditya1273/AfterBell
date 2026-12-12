"use client";

import { useEffect, useState } from "react";
import { useWaits } from "@/lib/local";
import { formatMoney } from "@/lib/format";
import { patienceSaved } from "@/lib/weekly";

/** Net dollars the viewer's tracked waits saved (or cost), graded at each reopen. */
export function PatienceSaved() {
  const waits = useWaits();
  const [opens, setOpens] = useState<Record<string, Record<string, number>>>({});
  const symbols = [...new Set(waits.map((w) => w.shareSymbol))].join(",");

  useEffect(() => {
    if (!symbols) return;
    Promise.all(
      symbols.split(",").map((s) =>
        fetch(`/api/reference?symbol=${s}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((b): [string, Record<string, number>] => [s, Object.fromEntries((b?.bars ?? []).map((x: { at: string; open: number }) => [x.at.slice(0, 10), x.open]))])
          .catch((): [string, Record<string, number>] => [s, {}])
      )
    ).then((rows) => setOpens(Object.fromEntries(rows)));
  }, [symbols]);

  if (!waits.length) {
    return <p className="surface p-6 text-sm text-muted-foreground">When AfterBell says &ldquo;Wait for the bell&rdquo; on a buy, tap &ldquo;I&apos;ll wait&rdquo;. The reopen grades it here.</p>;
  }
  const graded = waits.flatMap((w) => {
    const open = opens[w.shareSymbol]?.[w.reopenAt.slice(0, 10)];
    return open ? [{ w, saved: patienceSaved(w, open) }] : [];
  });
  const net = graded.reduce((n, g) => n + g.saved, 0);
  const pending = waits.length - graded.length;

  return (
    <div className="surface flex flex-col gap-3 p-6 sm:p-8">
      <p className="text-lg font-semibold">
        Patience {net >= 0 ? "saved" : "cost"} <span className={net >= 0 ? "text-up" : "text-down"}>{formatMoney(Math.abs(net))}</span>
        <span className="text-sm font-normal text-muted-foreground">
          {" "}
          · {graded.length} graded{pending ? `, ${pending} awaiting the reopen` : ""}
        </span>
      </p>
      <ul className="flex flex-col gap-1 font-mono text-xs text-muted-foreground">
        {graded.slice(0, 5).map(({ w, saved }) => (
          <li key={w.at}>
            {w.token} {formatMoney(w.sizeUsd)} at {formatMoney(w.price)} → reopen {formatMoney(opens[w.shareSymbol][w.reopenAt.slice(0, 10)] * w.unit)}: {saved >= 0 ? "saved" : "cost"} {formatMoney(Math.abs(saved))}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">Net of the times waiting was wrong. Graded against the listed share&apos;s open (outside CoinGecko).</p>
    </div>
  );
}
