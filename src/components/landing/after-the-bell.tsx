"use client";

import Link from "next/link";
import type { BellGap } from "@/lib/api/bell-gap";
import type { LedgerBasket } from "@/lib/api/ledger";
import { formatAgo } from "@/lib/format";
import { useJson } from "@/lib/use-json";
import { BellGapChart } from "./bell-gap";

const pct = (bps: number | null) => (bps == null ? "—" : `${(Math.abs(bps) / 100).toFixed(2)}%`);

/** The night band's live content, loaded in its own requests so the page itself stays light. */
export function AfterTheBell({ rwaId }: { rwaId: string }) {
  const g = useJson<BellGap>(`/api/bell-gap?rwa_id=${rwaId}`);
  const b = useJson<LedgerBasket>("/api/ledger");
  const h = b && b.live ? b.headline : null;
  // Distinct closures, not token-windows: the same weekend graded for 12 tokens is still one weekend.
  const closures = b && b.live ? new Set(b.assets.flatMap((a) => a.tokens.flatMap((t) => t.windows.filter((w) => w.kind === "weekend").map((w) => w.reopenAt)))).size : 0;

  return (
    <>
      {g === null ? <div className="h-[70vh] animate-pulse" aria-busy /> : g ? <BellGapChart g={g} /> : <div className="h-24" />}
      {h && h.weekendAbsErrorBps != null && b && (
        <div className="grid gap-12 border-night-line pt-16 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-5">
            <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">
              Over the last {closures} weekend and holiday closures, token prices missed the next open by a median {pct(h.weekendAbsErrorBps)}.
            </h2>
            <p className="max-w-xl text-[17px] leading-relaxed text-night-muted">
              The Reopen Ledger graded {h.weekendWindows} closed-market windows across {h.tokens} tokens on the top-ranked stocks against where each share actually
              opened. The token beat the last close as a forecast {h.beatCloseRate == null ? "—" : `${Math.round(h.beatCloseRate * 100)}%`} of the time, so it carries
              real information. It just isn&apos;t the price until the bell says so.
            </p>
            <Link href="/ledger" className="self-start press rounded-full border border-night-line px-5 py-2.5 text-sm font-medium hover:border-night-text">
              See every window
            </Link>
            <p className="text-[13px] text-night-muted">
              Updated {formatAgo(b.builtAt ?? b.generatedAt)}. Rebuilt after every US market open{b.fresh === false ? "; today's update is running now" : ""}.
            </p>
          </div>
          <div>
            <p className="text-sm text-night-muted">Median miss against the reopen, by issuer</p>
            <ol className="rows mt-3 -mx-3">
              {b.byIssuer.slice(0, 6).map((i) => (
                <li key={i.issuer} className="flex items-baseline justify-between gap-4 py-3 text-[15px]">
                  <span>{i.issuer}</span>
                  <span className="tabular text-night-muted">
                    <span className="text-night-text">{pct(i.medianAbsErrorBps)}</span> over {i.windows} windows
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
