"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { SEVERITY } from "./verdict-style";
import { TruthReceipt } from "@/components/receipt/truth-receipt";
import type { PreTradeAnswer } from "@/lib/api/check";
import { formatMoney } from "@/lib/format";
import { DOORS_AS_OF, REGION_LABEL, type Access, type Region } from "@/lib/doors";
import { recordWait, saveRegion, useRegion, useWaits } from "@/lib/local";
import { countdown } from "@/lib/session";
import type { EvidenceReceipt } from "@/lib/types";
import { cn } from "@/lib/utils";


const ACCESS: Record<Access, [string, string]> = {
  open: ["Open to you", "text-pulse"],
  professional: ["Professional investors only", "text-brass"],
  excluded: ["Not offered where you are", "text-risk"],
  unknown: ["Issuer docs don't say for your region", "text-muted-foreground"],
};

const SIZES = [500, 1000, 5000, 25000];

type Token = { coinId: string; symbol: string | null; issuer: string | null };

/** Which receipt backs which evidence row. */
function receiptFor(label: string, r: PreTradeAnswer["receipts"]): EvidenceReceipt | null {
  if (label.startsWith("Token price")) return r.tokenPrice;
  if (label.startsWith("Listed share")) return r.reference;
  if (label.startsWith("Impact") || label.startsWith("Deepest pools")) return r.depth;
  return null;
}

/** "I want to buy or sell $X of token T now. Should I?" Calls /api/check. */
export function AfterBellPanel({ rwaId, tokens, initialToken }: { rwaId: string; tokens: Token[]; initialToken?: string }) {
  const [coinId, setCoinId] = useState<string>(initialToken && tokens.some((t) => t.coinId === initialToken) ? initialToken : "");
  const [side, setSide] = useState<"buy" | "sell">("buy");
  const [size, setSize] = useState("1000");
  const stored = useRegion();
  const region: Region = stored in REGION_LABEL ? (stored as Region) : "OTHER";
  const waits = useWaits();
  const [res, setRes] = useState<{ ok: true; a: PreTradeAnswer } | { ok: false; error: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const amount = Number(size);
    if (!(amount > 0)) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      const q = new URLSearchParams({ rwa_id: String(rwaId), side, size: String(amount), region, ...(coinId ? { coin_id: coinId } : {}) });
      fetch(`/api/check?${q}`, { signal: ctrl.signal })
        .then(async (r) => {
          const b = await r.json();
          setRes(r.ok ? { ok: true, a: b } : { ok: false, error: b?.error?.title ?? "The check didn't complete. Try again." });
        })
        .catch((e: Error) => e.name !== "AbortError" && setRes({ ok: false, error: "AfterBell didn't respond. Check your connection and try again." }))
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [rwaId, coinId, side, size, region]);

  const a = res?.ok ? res.a : null;
  const sev = a ? SEVERITY[a.verdict.code] : null;
  const receipts = a ? a.verdict.rows.map((r) => receiptFor(r.label, a.receipts)) : [];
  const numbered = [...new Set(receipts.filter(Boolean))] as EvidenceReceipt[];
  const tracking = a && waits.some((w) => w.rwaId === a.rwaId && w.reopenAt === a.session.nextOpen);

  return (
    <div className="grid overflow-hidden rounded-[var(--radius-panel)] border bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Left: the question and the answer */}
      <div className="flex flex-col gap-6 p-5 sm:p-7 lg:border-r">
        <fieldset className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <legend className="sr-only">Trade to check</legend>
          <label className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1 xl:col-span-2">
            <span className="eyebrow">Token</span>
            <select value={coinId} onChange={(e) => setCoinId(e.target.value)} className="h-10 rounded-[var(--radius-chip)] border bg-background px-3">
              <option value="">Largest priced token</option>
              {tokens.map((t) => (
                <option key={t.coinId} value={t.coinId}>
                  {t.symbol ?? t.coinId}
                  {t.issuer ? `, ${t.issuer}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col gap-1.5">
            <span className="eyebrow" id="side-label">
              I want to
            </span>
            <div role="radiogroup" aria-labelledby="side-label" className="grid h-10 grid-cols-2 rounded-[var(--radius-chip)] border bg-background p-0.5">
              {(["buy", "sell"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={side === s}
                  onClick={() => setSide(s)}
                  className={cn("rounded-[6px] text-sm font-medium capitalize transition-colors", side === s ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground")}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className="eyebrow">Amount in USD</span>
            <input
              inputMode="decimal"
              value={size}
              onChange={(e) => setSize(e.target.value.replace(/[^\d.]/g, ""))}
              className="h-10 rounded-[var(--radius-chip)] border bg-background px-3 tabular"
            />
          </label>
          <div className="flex flex-wrap gap-1.5 sm:col-span-2 lg:col-span-1 xl:col-span-2" aria-label="Quick amounts">
            {SIZES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setSize(String(v))}
                className={cn("rounded-full border px-3 py-1 text-[13px] tabular", Number(size) === v ? "border-foreground" : "text-muted-foreground hover:text-foreground")}
              >
                ${v.toLocaleString("en-US")}
              </button>
            ))}
          </div>
        </fieldset>

        <div aria-live="polite" className="min-h-40">
          {res && !res.ok && <p className="rounded-[var(--radius-chip)] border border-risk/35 bg-risk-soft p-4 text-sm text-risk">{res.error}</p>}
          {!res && <div className="h-40 animate-pulse rounded-[var(--radius-panel)] bg-muted" />}
          {a && sev && (
            <div className={cn("flex flex-col gap-3 rounded-[var(--radius-panel)] border p-5 transition-opacity", sev.ring, loading && "opacity-60")} role="status">
              <div className="flex items-center gap-3">
                <span className={cn("grid size-9 place-items-center rounded-full border-2 border-current", sev.tone)} aria-hidden>
                  <sev.icon className="size-4" strokeWidth={2.5} />
                </span>
                <h3 className={cn("text-xl font-semibold tracking-tight", sev.tone)}>{a.verdict.label}</h3>
                {loading && <Loader2 className="ml-auto size-4 animate-spin text-muted-foreground" aria-label="Rechecking" />}
              </div>
              <p className="text-[15px] leading-relaxed">{a.verdict.reason}</p>
              {!a.session.open && (
                <p className="text-[13px] text-muted-foreground">
                  The US market opens in {countdown(a.session.nextOpen)}. Checked: {side} ${Number(size).toLocaleString("en-US")} of {a.token.symbol}, issued by {a.token.issuer ?? "an unreported issuer"}.
                </p>
              )}
              {a.verdict.code === "SWITCH_WRAPPER" && a.verdict.switchTo && (
                <button type="button" onClick={() => setCoinId(a.verdict.switchTo!.coinId)} className="self-start rounded-full bg-action px-4 py-1.5 text-sm font-medium text-action-foreground">
                  Check {a.verdict.switchTo.symbol ?? "that token"} instead
                </button>
              )}
              {a.verdict.code === "WAIT_FOR_THE_BELL" &&
                a.side === "buy" &&
                a.shareSymbol &&
                a.receipts.tokenPrice?.value != null &&
                (tracking ? (
                  <p className="text-[13px] font-medium">Tracking this wait. Your Pulse page grades it at the reopen.</p>
                ) : (
                  <button
                    type="button"
                    className="self-start rounded-full border border-current px-4 py-1.5 text-sm font-medium text-brass"
                    onClick={() =>
                      recordWait({
                        rwaId: a.rwaId,
                        token: a.token.symbol ?? String(a.token.coinId),
                        shareSymbol: a.shareSymbol!,
                        price: Number(a.receipts.tokenPrice!.value),
                        unit: a.verdict.unit,
                        sizeUsd: a.sizeUsd,
                        reopenAt: a.session.nextOpen,
                        at: a.generatedAt,
                      })
                    }
                  >
                    Wait, and grade it at the reopen
                  </button>
                ))}
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground">A check on the data, not investment advice. AfterBell never places trades.</p>
      </div>

      {/* Right: the evidence, then the door */}
      <div className="flex flex-col gap-6 p-5 sm:p-7">
        <div>
          <h3 className="text-sm font-semibold">Why</h3>
          {a ? (
            <dl className="rows mt-3 -mx-3">
              {a.verdict.rows.map((r, i) => {
                const rc = receipts[i];
                const n = rc ? numbered.indexOf(rc) + 1 : 0;
                return (
                  <div key={r.label} className="grid grid-cols-[minmax(7rem,9.5rem)_1fr_1.5rem] items-baseline gap-3 py-2.5 text-sm">
                    <dt className="text-muted-foreground">{r.label}</dt>
                    <dd className="min-w-0 break-words">{r.value}</dd>
                    <dd>
                      {rc && (
                        <TruthReceipt receipt={rc} display={typeof rc.value === "number" ? formatMoney(rc.value) : String(rc.value ?? "—")} hideCue>
                          <span className="grid size-6 place-items-center rounded-full border text-[11px] font-medium text-muted-foreground hover:border-foreground hover:text-foreground" aria-label={`Receipt ${n}: ${rc.label}`}>
                            {n}
                          </span>
                        </TruthReceipt>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ) : (
            <div className="mt-3 flex flex-col gap-2">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-9 animate-pulse rounded bg-muted" />
              ))}
            </div>
          )}
          {a && numbered.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">{numbered.length} sources. Open a numbered receipt for the exact call, its timestamps and the response hash.</p>
          )}
        </div>

        <div className="pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">The door{a?.door ? `: ${a.door.issuer}` : ""}</h3>
            <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
              I&apos;m in
              <select value={region} onChange={(e) => saveRegion(e.target.value)} className="h-8 rounded-[var(--radius-chip)] border bg-background px-2 text-foreground">
                {(Object.keys(REGION_LABEL) as Region[]).map((r) => (
                  <option key={r} value={r}>
                    {REGION_LABEL[r]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {a?.door ? (
            <div className="mt-3 flex flex-col gap-3 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium">{a.door.sec === "custodial" ? "Custodial: backed by the share" : "Synthetic: an issuer instrument"}</span>
                {a.door.access && <span className={cn("text-[13px] font-medium", ACCESS[a.door.access][1])}>{ACCESS[a.door.access][0]}</span>}
              </p>
              <dl className="grid grid-cols-[8.5rem_1fr] gap-y-2 text-[13.5px]">
                <dt className="text-muted-foreground">You hold</dt>
                <dd>{a.door.holds}</dd>
                <dt className="text-muted-foreground">Redeem into</dt>
                <dd>{a.door.redeemInto}</dd>
                <dt className="text-muted-foreground">Minimum</dt>
                <dd>{a.door.minimumUsd != null ? formatMoney(a.door.minimumUsd) : "Not stated"}</dd>
                <dt className="text-muted-foreground">Door hours</dt>
                <dd>{a.door.hours ?? "Not stated in the issuer's documents"}</dd>
                <dt className="text-muted-foreground">Dividends</dt>
                <dd>{a.door.dividends}</dd>
              </dl>
              <p className="text-xs text-muted-foreground">
                From the issuer&apos;s own documents, checked {DOORS_AS_OF}.{" "}
                {a.door.sources.map((s, i) => (
                  <a key={s} href={s} target="_blank" rel="noreferrer" className="mr-2 underline underline-offset-2">
                    Source {i + 1}
                  </a>
                ))}
              </p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{a ? "This issuer isn't in the door registry yet, so who can mint or redeem is unknown." : "Loading the issuer's door."}</p>
          )}
        </div>
      </div>
    </div>
  );
}
