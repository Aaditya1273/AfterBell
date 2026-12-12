"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, Wallet } from "lucide-react";
import { SEVERITY } from "@/components/rwa/verdict-style";
import { CoinGeckoAttribution } from "@/components/attribution";
import type { WalletCheck } from "@/lib/api/wallet";
import type { ShieldReport } from "@/lib/api/shield";
import { SHIELD_LABEL } from "@/lib/shield";
import { formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

/** A public wallet that holds many tokenized stocks on Solana (a top TSLAx holder), for trying the check without connecting. */
export const SAMPLE_WALLET = "7ANWqbfHRqRr4Y7KgZguXJXoPk3HFoWLqq6ET8e9HRmb";

export type Provider = { isPhantom?: boolean; connect: () => Promise<{ publicKey: { toString(): string } }> };
export const provider = (): Provider | null => {
  const w = window as unknown as { phantom?: { solana?: Provider }; solflare?: Provider; solana?: Provider };
  return w.phantom?.solana ?? w.solflare ?? w.solana ?? null;
};
export const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const pct = (x: number | null) => (x == null ? "—" : `${x >= 0 ? "+" : ""}${(x * 100).toFixed(2)}%`);

export function WalletCheckPanel() {
  const [address, setAddress] = useState("");
  const [data, setData] = useState<WalletCheck | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loans, setLoans] = useState<ShieldReport | null>(null);

  async function run(addr: string) {
    const a = addr.trim();
    setAddress(a);
    setError(null);
    setData(null);
    setLoans(null);
    setLoading(true);
    // Loans against these stocks (Kamino), graded by the Liquidation Shield; best-effort, alongside the holdings.
    fetch(`/api/shield?address=${encodeURIComponent(a)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((b) => setLoans(b as ShieldReport | null))
      .catch(() => {});
    try {
      const res = await fetch(`/api/wallet?address=${encodeURIComponent(a)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body?.error?.detail ?? body?.error?.title ?? "The check failed");
      setData(body as WalletCheck);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The check failed");
    } finally {
      setLoading(false);
    }
  }

  async function connect() {
    const p = provider();
    if (!p) return setError("No Solana wallet found in this browser. Install Phantom or Solflare, or paste an address.");
    try {
      // Read-only: AfterBell only asks for the public key. Nothing is signed or sent.
      const { publicKey } = await p.connect();
      await run(publicKey.toString());
    } catch {
      setError("The wallet didn't connect. Try again, or paste the address.");
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="surface flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={connect} className="press inline-flex items-center gap-2 rounded-full bg-[#7B3FE4] px-5 py-2.5 text-sm font-medium text-white">
            <Wallet className="size-4" aria-hidden />
            Connect a Solana wallet
          </button>
          <button type="button" onClick={() => run(SAMPLE_WALLET)} className="press rounded-full border px-5 py-2.5 text-sm font-medium hover:border-foreground/40">
            Try a public wallet
          </button>
        </div>
        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault();
            run(address);
          }}
        >
          <label htmlFor="sol-address" className="sr-only">
            Solana wallet address
          </label>
          <input
            id="sol-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Or paste any Solana address"
            spellCheck={false}
            className="h-11 min-w-0 flex-1 rounded-[var(--radius-chip)] border bg-background px-4 font-mono text-sm"
          />
          <button type="submit" disabled={loading || !address.trim()} className="press h-11 rounded-full bg-action px-5 text-sm font-medium text-action-foreground disabled:opacity-50">
            Check
          </button>
        </form>
        <p className="text-xs text-muted-foreground">Read-only. AfterBell reads public balances through the CoinGecko API; it never asks you to sign anything.</p>
      </div>

      {loading && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Reading {short(address)} and checking each position…
        </p>
      )}
      {error && <p className="rounded-[var(--radius-panel)] border border-risk/35 bg-risk-soft p-4 text-sm">{error}</p>}

      {data && (
        <div className="flex flex-col gap-5">
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["Tokenized stocks held", formatMoney(data.tokenized.valueUsd)],
              ["Positions", String(data.tokenized.holdings)],
              ["Issuers", String(data.tokenized.issuers)],
              ["US market", data.session.open ? "Open" : `Closed (${data.session.state})`],
            ].map(([k, v]) => (
              <div key={k} className="surface p-4">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="mt-1 text-2xl font-semibold tabular">{v}</dd>
              </div>
            ))}
          </dl>

          {loans && loans.loans.length > 0 && (
            <Link href={`/shield?address=${data.address}`} className="surface flex flex-wrap items-center justify-between gap-3 border-risk/35 p-4 hover:border-foreground/40">
              <span className="text-sm">
                <strong>{loans.loans.length} Kamino loan{loans.loans.length > 1 ? "s" : ""}</strong> against these stocks:{" "}
                {loans.loans.map((l) => `${SHIELD_LABEL[l.result.status]} (${(l.result.buffer * 100).toFixed(1)}% buffer)`).join("; ")}
              </span>
              <span className="text-sm font-medium text-action">Open Liquidation Shield →</span>
            </Link>
          )}

          {data.holdings.length === 0 ? (
            <p className="surface p-5 text-sm text-muted-foreground">No tokenized stocks, ETFs or metals found in {short(data.address)} on Solana.</p>
          ) : (
            <ul className="rows surface flex flex-col p-2" aria-label="Tokenized positions">
              {data.holdings.map((h) => {
                const s = h.check ? SEVERITY[h.check.code] : null;
                const Icon = s?.icon;
                return (
                  <li key={h.coinId} className="grid gap-3 px-4 py-4 sm:grid-cols-[12rem_1fr_auto] sm:items-center">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-medium">{h.symbol}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {h.assetName} · {h.issuer ?? "issuer n/a"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      {h.check && s && Icon ? (
                        <div className={cn("flex items-start gap-2.5 rounded-[var(--radius-chip)] border px-3 py-2", s.ring)}>
                          <Icon className={cn("mt-0.5 size-4 shrink-0", s.tone)} aria-hidden />
                          <div className="min-w-0">
                            <p className={cn("text-sm font-semibold", s.tone)}>Selling it all now: {h.check.label}</p>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              {h.check.reason} Premium vs share {pct(h.check.premium)}.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">Open the asset to check this position.</p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 sm:flex-col sm:items-end">
                      <span className="font-semibold tabular">{formatMoney(h.valueUsd)}</span>
                      <Link href={`/passport/${h.rwaId}?token=${h.coinId}#afterbell`} className="text-xs font-medium text-action hover:underline">
                        Check another size
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Wallet {short(data.address)} read {new Date(data.retrievedAt).toUTCString()}. The {data.checked} largest positions are checked as a sell of the whole position.
            </p>
            <CoinGeckoAttribution />
          </div>
        </div>
      )}
    </div>
  );
}
