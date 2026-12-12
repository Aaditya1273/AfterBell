import Link from "next/link";
import { TruthReceipt } from "@/components/receipt/truth-receipt";
import { SEVERITY } from "@/components/rwa/verdict-style";
import type { PreTradeAnswer } from "@/lib/api/check";
import { formatEt, formatMoney } from "@/lib/format";
import type { EvidenceReceipt } from "@/lib/types";
import { cn } from "@/lib/utils";

const SHOW = ["Token price", "Listed share", "Premium vs share", "Impact at"];

/** The hero object: one real AfterBell answer, rendered on the server from live data. */
export function VerdictTicket({ a }: { a: PreTradeAnswer }) {
  const sev = SEVERITY[a.verdict.code];
  const rows = a.verdict.rows.filter((r) => SHOW.some((s) => r.label.startsWith(s)));
  const receiptFor = (label: string): EvidenceReceipt | null =>
    label.startsWith("Token price") ? a.receipts.tokenPrice : label.startsWith("Listed share") ? a.receipts.reference : label.startsWith("Impact") ? a.receipts.depth : null;
  const sources = [a.receipts.tokenPrice, a.receipts.reference, a.receipts.depth].filter(Boolean) as EvidenceReceipt[];

  return (
    <article className="relative rounded-[var(--radius-panel)] border bg-paper" style={{ boxShadow: "var(--shadow-lift)" }} aria-label={`Live check: ${a.verdict.label}`}>
      <header className="flex items-start justify-between gap-4 px-6 py-4">
        <div>
          <p className="text-[15px] font-semibold">
            {a.side === "buy" ? "Buy" : "Sell"} ${a.sizeUsd.toLocaleString("en-US")} of {a.token.symbol}
          </p>
          <p className="text-[13px] text-muted-foreground">
            {a.asset}, issued by {a.token.issuer ?? "an unreported issuer"}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium", a.session.open ? "border-pulse/40 text-pulse" : "border-brass/40 text-brass")}>
          {a.session.open ? "US market open" : "US market closed"}
        </span>
      </header>

      <div className="px-6 pt-5">
        <div className={cn("flex items-start gap-3 rounded-[var(--radius-chip)] border p-4", sev.ring)}>
          <span className={cn("mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border-2 border-current", sev.tone)} aria-hidden>
            <sev.icon className="size-4" strokeWidth={2.5} />
          </span>
          <div>
            <p className={cn("text-lg font-semibold leading-tight", sev.tone)}>{a.verdict.label}</p>
            <p className="mt-1 text-sm leading-relaxed">{a.verdict.reason}</p>
          </div>
        </div>
      </div>

      <dl className="rows px-3 py-2">
        {rows.map((r) => {
          const rc = receiptFor(r.label);
          return (
            <div key={r.label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <dt className="text-muted-foreground">{r.label}</dt>
              <dd className="flex items-center gap-2 text-right">
                <span>{r.value}</span>
                {rc && (
                  <TruthReceipt receipt={rc} display={typeof rc.value === "number" ? formatMoney(rc.value) : String(rc.value ?? "—")} hideCue>
                    <span className="grid size-5 place-items-center rounded-full border text-[10px] font-medium text-muted-foreground hover:border-foreground hover:text-foreground" aria-label={`Receipt: ${rc.label}`}>
                      {sources.indexOf(rc) + 1}
                    </span>
                  </TruthReceipt>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <footer className="band flex flex-wrap items-center justify-between gap-3 rounded-b-[var(--radius-panel)] px-6 py-3.5 text-[13px] text-muted-foreground">
        <span>
          Checked {formatEt(a.generatedAt)} from {sources.length} sources
        </span>
        <Link href={`/passport/${a.rwaId}#afterbell`} className="font-medium text-action hover:underline">
          Check your own trade
        </Link>
      </footer>
    </article>
  );
}
