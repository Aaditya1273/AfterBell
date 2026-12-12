"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Pause, ShieldAlert, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import { CoinGeckoAttribution } from "@/components/attribution";
import { provider, short } from "@/components/wallet/wallet-check";
import type { ShieldLoan, ShieldReport } from "@/lib/api/shield";
import { SHIELD_LABEL, type ShieldStatus } from "@/lib/shield";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A public Solana wallet with a live Kamino loan against TSLAx, for trying the shield without connecting. */
export const SAMPLE_BORROWER = "54JMujhRfdfFq7ixFu6S4LTcThihaxoz6yPzWF8MgJ4Y";

const STYLE: Record<ShieldStatus, { icon: LucideIcon; tone: string; ring: string }> = {
  liquidatable: { icon: ShieldAlert, tone: "text-risk", ring: "border-risk/35 bg-risk-soft" },
  gap_risk: { icon: TriangleAlert, tone: "text-risk", ring: "border-risk/35 bg-risk-soft" },
  thin_buffer: { icon: Pause, tone: "text-brass", ring: "border-brass/35 bg-brass-soft" },
  covered: { icon: Check, tone: "text-pulse", ring: "border-pulse/35 bg-pulse-soft" },
  no_history: { icon: Pause, tone: "text-muted-foreground", ring: "bg-muted" },
};
const pct = (x: number, d = 1) => `${x >= 0 ? "+" : "−"}${Math.abs(x * 100).toFixed(d)}%`;
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "America/New_York" });

/** Every graded closure as a bar, with the loan's liquidation line across them. */
function ClosureChart({ loan }: { loan: ShieldLoan }) {
  const r = loan.result;
  if (!r.series.length) return null;
  const lo = Math.min(-r.buffer, ...r.series.map((c) => c.move), -0.02);
  const hi = Math.max(0.02, ...r.series.map((c) => c.move));
  const W = 640, H = 150, bw = W / r.series.length;
  const y = (v: number) => ((hi - v) / (hi - lo)) * H;
  const line = r.buffer > 0 ? y(-r.buffer) : null;
  return (
    <figure className="flex flex-col gap-2">
      <svg viewBox={`0 0 ${W} ${H + 4}`} className="h-auto w-full" role="img" aria-label={`${r.closures} market closures; ${r.hits.length} fell past this loan's liquidation line`}>
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} className="stroke-border" />
        {r.series.map((c, i) => {
          const hit = c.move <= -r.buffer;
          return (
            <rect key={c.reopenAt} x={i * bw + 1} width={Math.max(1, bw - 2)} y={Math.min(y(0), y(c.move))} height={Math.max(1, Math.abs(y(c.move) - y(0)))} rx={1}
              className={hit ? "fill-risk" : c.kind === "weekend" ? "fill-foreground/55" : "fill-foreground/25"}>
              <title>{`${day(c.reopenAt)} reopen (${c.kind}): ${pct(c.move)}`}</title>
            </rect>
          );
        })}
        {line != null && <line x1={0} x2={W} y1={line} y2={line} strokeDasharray="5 4" className="stroke-risk" strokeWidth={1.5} />}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Each bar is one US market closure in the last 90 days (darker = weekend): the worst your collateral moved before the reopen. Dashed line: this loan liquidates
        {loan.result.buffer > 0 ? ` at ${pct(-loan.result.buffer)}` : " now"}.
      </figcaption>
    </figure>
  );
}

function LoanCard({ loan }: { loan: ShieldLoan }) {
  const r = loan.result;
  const s = STYLE[r.status];
  const Icon = s.icon;
  const collateral = loan.stock.reduce((n, p) => n + p.valueUsd, 0) + loan.other.reduce((n, p) => n + p.valueUsd, 0);
  return (
    <article className="surface flex flex-col gap-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {loan.market ?? "What-if loan"}
          {loan.obligation && <span className="font-mono"> · {short(loan.obligation)}</span>}
        </p>
        <p className="text-sm tabular">
          {formatMoney(collateral)} collateral · {formatMoney(loan.debtUsd)} debt{loan.liquidationLtv != null && ` · liquidates at ${Math.round(loan.liquidationLtv * 100)}% LTV`}
        </p>
      </div>

      <div className={cn("flex items-start gap-3 rounded-[var(--radius-chip)] border px-4 py-3", s.ring)}>
        <Icon className={cn("mt-0.5 size-5 shrink-0", s.tone)} aria-hidden />
        <div className="flex min-w-0 flex-col gap-1">
          <p className={cn("text-lg font-semibold", s.tone)}>{SHIELD_LABEL[r.status]}</p>
          <p className="text-sm leading-relaxed">
            {r.buffer > 0 ? (
              <>
                Liquidates if the stock collateral falls <strong>{(r.buffer * 100).toFixed(1)}%</strong>:{" "}
                {r.liquidationPrices.filter((p) => p.at != null).map((p, i) => (
                  <span key={p.rwaId}>
                    {i > 0 && ", "}
                    <span className="font-mono">{p.symbol}</span> below <strong className="tabular">{formatMoney(p.at)}</strong> (now {formatMoney(p.price)})
                  </span>
                ))}
                .
              </>
            ) : (
              "The debt is already past the liquidation limit."
            )}{" "}
            {r.worst &&
              (r.hits.length
                ? `${r.hits.length} of the last ${r.closures} closures fell that far, worst ${pct(r.worst.move)} into the ${day(r.worst.reopenAt)} reopen.`
                : `None of the last ${r.closures} closures fell that far; the worst was ${pct(r.worst.move)} into the ${day(r.worst.reopenAt)} reopen.`)}
          </p>
          {r.repayUsd > 0 && (
            <p className="text-sm font-medium">
              Repay {formatMoney(r.repayUsd)} (or add the same value of stable collateral) to survive the worst graded closure with a 1.5× margin ({(r.target * 100).toFixed(1)}% buffer).
            </p>
          )}
        </div>
      </div>

      <ClosureChart loan={loan} />

      <ul className="flex flex-wrap gap-2 text-xs">
        {loan.stock.map((p) => (
          <li key={p.rwaId} className="rounded-full border px-2.5 py-1 tabular">
            <span className="font-mono">{p.symbol}</span> {formatMoney(p.valueUsd)}
          </li>
        ))}
        {loan.other.map((p) => (
          <li key={p.symbol} className="rounded-full border border-dashed px-2.5 py-1 tabular text-muted-foreground">
            <span className="font-mono">{p.symbol}</span> {formatMoney(p.valueUsd)} (held flat)
          </li>
        ))}
      </ul>
      {loan.source === "kamino" && (
        <a href="https://app.kamino.finance/" target="_blank" rel="noopener" className="self-start text-sm font-medium text-action hover:underline">
          Manage this loan on Kamino →
        </a>
      )}
    </article>
  );
}

export function ShieldPanel({ tokens }: { tokens: { coinId: string; symbol: string }[] }) {
  const [address, setAddress] = useState("");
  const [data, setData] = useState<ShieldReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [what, setWhat] = useState({ coinId: tokens[0]?.coinId ?? "", collateral: "10000", debt: "6500", ltv: "75" });

  async function load(qs: string) {
    setError(null);
    setData(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/shield?${qs}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.detail ?? body?.error?.title ?? "The check failed");
      setData(body as ShieldReport);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check failed");
    } finally {
      setLoading(false);
    }
  }
  const run = (a: string) => {
    setAddress(a.trim());
    return load(`address=${encodeURIComponent(a.trim())}`);
  };
  // /shield?address=… (linked from the wallet check) runs straight away.
  useEffect(() => {
    const a = new URLSearchParams(window.location.search).get("address");
    if (a) void Promise.resolve(a).then(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function connect() {
    const p = provider();
    if (!p) return setError("No Solana wallet found in this browser. Install Phantom or Solflare, or paste an address.");
    try {
      // Read-only: only the public key. Nothing is signed or sent.
      const { publicKey } = await p.connect();
      await run(publicKey.toString());
    } catch {
      setError("The wallet didn't connect. Try again, or paste the address.");
    }
  }

  const input = "h-11 min-w-0 rounded-[var(--radius-chip)] border bg-background px-3 text-sm";
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="surface flex flex-col gap-4 p-5 sm:p-6">
          <p className="font-medium">Your loans on Kamino</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={connect} className="press inline-flex items-center gap-2 rounded-full bg-[#7B3FE4] px-5 py-2.5 text-sm font-medium text-white">
              <Wallet className="size-4" aria-hidden />
              Connect a Solana wallet
            </button>
            <button type="button" onClick={() => run(SAMPLE_BORROWER)} className="press rounded-full border px-5 py-2.5 text-sm font-medium hover:border-foreground/40">
              Try a public borrower
            </button>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              if (address.trim()) run(address);
            }}
          >
            <label htmlFor="shield-address" className="sr-only">
              Solana wallet address
            </label>
            <input id="shield-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Or paste any Solana address" spellCheck={false} className={cn(input, "flex-1 px-4 font-mono")} />
            <button type="submit" disabled={loading || !address.trim()} className="press h-11 rounded-full bg-action px-5 text-sm font-medium text-action-foreground disabled:opacity-50">
              Check loans
            </button>
          </form>
          <p className="text-xs text-muted-foreground">Read-only. Reads the wallet&apos;s loans in Kamino&apos;s xStocks markets; never asks you to sign.</p>
        </div>

        <form
          className="surface flex flex-col gap-4 p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            const ltv = Number(what.ltv) / 100;
            load(`coin_id=${encodeURIComponent(what.coinId)}&collateral=${Number(what.collateral)}&debt=${Number(what.debt)}&liq_ltv=${ltv}`);
          }}
        >
          <p className="font-medium">Or plan a loan</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Collateral
              <select value={what.coinId} onChange={(e) => setWhat({ ...what, coinId: e.target.value })} className={input}>
                {tokens.map((t) => (
                  <option key={t.coinId} value={t.coinId}>
                    {t.symbol}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Collateral value (USD)
              <input inputMode="decimal" value={what.collateral} onChange={(e) => setWhat({ ...what, collateral: e.target.value })} className={cn(input, "tabular")} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Borrowed (USD)
              <input inputMode="decimal" value={what.debt} onChange={(e) => setWhat({ ...what, debt: e.target.value })} className={cn(input, "tabular")} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-muted-foreground">
              Liquidation LTV (%)
              <input inputMode="decimal" value={what.ltv} onChange={(e) => setWhat({ ...what, ltv: e.target.value })} className={cn(input, "tabular")} />
            </label>
          </div>
          <button type="submit" disabled={loading} className="press h-11 self-start rounded-full bg-action px-5 text-sm font-medium text-action-foreground disabled:opacity-50">
            Grade this loan
          </button>
        </form>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Reading loans and grading them against every closure…
        </p>
      )}
      {error && <p className="rounded-[var(--radius-panel)] border border-risk/35 bg-risk-soft p-4 text-sm">{error}</p>}

      {data && (
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted-foreground">
            {data.session.open ? "The US market is open now." : `The US market is closed (${data.session.state}); the next reopen is the gap these loans have to survive.`}
          </p>
          {data.loans.length === 0 ? (
            <p className="surface p-5 text-sm text-muted-foreground">No open loans in Kamino&apos;s xStocks markets for {data.address ? short(data.address) : "this wallet"}.</p>
          ) : (
            data.loans.map((l) => <LoanCard key={l.obligation ?? "what-if"} loan={l} />)
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <p>
              Closure history: {data.history.map((h) => `${h.rwaId} (${h.closures}, ${h.from === "ledger" ? "Reopen Ledger" : "graded now"})`).join(", ") || "none"}. Token prices and
              history from CoinGecko; share opens and closes from the listed market; loans from Kamino&apos;s API (outside CoinGecko). Assumes the stock collateral moves together.
              Not investment advice.
            </p>
            <CoinGeckoAttribution />
          </div>
        </div>
      )}
    </div>
  );
}
