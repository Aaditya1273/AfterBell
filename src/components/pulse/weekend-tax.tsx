"use client";

import Link from "next/link";
import type { LedgerBasket } from "@/lib/api/ledger";
import { formatAgo, formatEt } from "@/lib/format";
import { useJson } from "@/lib/use-json";

/** "Weekend Gap": the three tokens whose closed-market price sat furthest from the next open last weekend. */
export function WeekendTax() {
  const basket = useJson<LedgerBasket>("/api/ledger");
  if (basket === null) return <div className="h-56 animate-pulse rounded-[var(--radius-panel)] border bg-paper" aria-busy />;
  if (!basket || !basket.live) return <p className="rounded-[var(--radius-panel)] border bg-paper p-6 text-sm text-muted-foreground">Last weekend&apos;s grades aren&apos;t available right now. Try again in a minute.</p>;

  const latest = basket.assets.flatMap((a) => a.tokens.map((t) => ({ a, t, w: t.windows.filter((w) => w.kind === "weekend").at(-1) }))).filter((x) => x.w);
  const week = latest.map((x) => x.w!.reopenAt).sort().at(-1);
  const top = latest
    .filter((x) => x.w!.reopenAt === week)
    .sort((x, y) => Math.abs(y.w!.medianPremiumBps) - Math.abs(x.w!.medianPremiumBps))
    .slice(0, 3);
  if (!top.length) return <p className="rounded-[var(--radius-panel)] border bg-paper p-6 text-sm text-muted-foreground">No weekend has been graded yet.</p>;

  return (
    <div className="flex flex-col gap-4 rounded-[var(--radius-panel)] border bg-paper p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-lg font-semibold">Weekend Gap</h3>
        <p className="text-[13px] text-muted-foreground">Graded at the reopen, {week ? formatEt(week) : ""}</p>
      </div>
      <ol className="rows -mx-3">
        {top.map(({ a, t, w }) => (
          <li key={t.coinId} className="flex items-baseline justify-between gap-4 py-3 text-[15px]">
            <Link href={`/passport/${a.rwaId}`} className="font-medium hover:underline">
              {t.symbol} <span className="font-normal text-muted-foreground">by {t.issuer ?? "unreported issuer"}</span>
            </Link>
            <span className={`tabular ${w!.medianPremiumBps > 0 ?"text-down" : "text-foreground"}`}>
              {w!.medianPremiumBps > 0 ? "▲ +" : "▼ "}
              {(w!.medianPremiumBps / 100).toFixed(2)}% vs the open
            </span>
          </li>
        ))}
      </ol>
      <p className="text-[13px] text-muted-foreground">
        The median weekend token price (CoinGecko) against the share&apos;s next open (outside CoinGecko). Above zero, weekend buyers paid more than the open; below zero, less.{" "}
        <Link href="/ledger" className="font-medium text-action hover:underline">
          Full ledger
        </Link>
        . Updated {formatAgo(basket.builtAt ?? basket.generatedAt)}.
      </p>
    </div>
  );
}
