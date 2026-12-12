import type { Metadata } from "next";
import Link from "next/link";
import { squeezeWatch } from "@/lib/api/squeeze";
import { describeCgError } from "@/lib/api/coingecko";
import { FLAG_TEXT, type PoolFlag } from "@/lib/pool-guard";
import { formatAgo } from "@/lib/format";
import { ErrorState } from "@/components/state/error-state";
import { CoinGeckoAttribution } from "@/components/attribution";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Squeeze Watch: meme coins paired against tokenized stocks on Solana",
  description:
    "Every Solana pool that pairs a meme coin with a tokenized stock, checked live: fresh, thin, churned, pumped or off-price pools where a weekend squeeze can print a fake stock price.",
  alternates: { canonical: "/squeeze" },
};
export const revalidate = 300;

const SHORT: Record<PoolFlag, string> = {
  off_price: "Off-price",
  churn: "Churned",
  pumped: "Pumped",
  lookalike: "Look-alike ticker",
  fresh: "Fresh",
  thin: "Thin",
  meme_pair: "Meme pair",
};
const SEVERE = new Set<PoolFlag>(["off_price", "churn", "pumped", "lookalike"]);
const usd = (n: number | null) => (n == null ? "—" : n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n).toLocaleString("en-US")}`);
const age = (h: number | null) => (h == null ? "—" : h < 48 ? `${Math.max(1, Math.round(h))}h` : `${Math.round(h / 24)}d`);

export default async function SqueezePage() {
  const w = await squeezeWatch().catch((e: unknown) => e as Error);
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-12 sm:px-6 lg:px-10">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">Squeeze Watch · Solana · live</p>
        <h1 className="display text-4xl leading-[1.08] sm:text-5xl">Where a tokenized stock&apos;s price can be faked</h1>
        <p className="max-w-3xl text-[17px] leading-relaxed text-muted-foreground">
          Anyone can open a pool that pairs a meme coin with a tokenized stock. A fresh, thin one is where a weekend squeeze happens: buy up the pool&apos;s supply and the stock
          prints a price no one can sell at. AfterBell scans every such pool on Solana and holds each one to CoinGecko&apos;s price for that stock token. Exit depth in every
          check counts only pools that pay cash.
        </p>
      </div>

      {w instanceof Error ? (
        <ErrorState title="Squeeze Watch is unavailable" detail={describeCgError(w).detail} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              [w.scanned, "meme/stock pools scanned"],
              [w.traps, "high-risk right now"],
              [usd(w.trapVolume24hUsd), "24h volume through them"],
              [w.stocksTargeted, "tokenized stocks targeted"],
            ].map(([v, k]) => (
              <div key={String(k)}>
                <dt className="sr-only">{k}</dt>
                <dd className="display text-4xl tabular sm:text-5xl">{v}</dd>
                <dd className="mt-1 text-sm text-muted-foreground">{k}</dd>
              </div>
            ))}
          </dl>

          <div className="overflow-x-auto rounded-xl border bg-paper">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="border-b text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Pool</th>
                  <th className="px-4 py-3 font-medium">Stock</th>
                  <th className="px-4 py-3 text-right font-medium">Stock price vs CoinGecko</th>
                  <th className="px-4 py-3 text-right font-medium">In pool</th>
                  <th className="px-4 py-3 text-right font-medium">24h volume</th>
                  <th className="px-4 py-3 text-right font-medium">Age</th>
                  <th className="px-4 py-3 font-medium">Why</th>
                </tr>
              </thead>
              <tbody>
                {w.pools.map((p) => (
                  <tr key={p.address} className="border-b last:border-0 align-top">
                    <td className="px-4 py-3">
                      <a href={p.url} target="_blank" rel="noopener" className="font-medium hover:underline">
                        {p.name}
                      </a>
                      <div className="text-xs text-muted-foreground">{p.dex ?? "DEX"}</div>
                    </td>
                    <td className="px-4 py-3">
                      {p.rwaId ? (
                        <Link href={`/passport/${p.rwaId}#afterbell`} className="font-mono hover:underline">
                          {p.stockSymbol ?? p.asset}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={cn("px-4 py-3 text-right tabular", p.flags.includes("off_price") && "font-semibold text-destructive")}>
                      {p.deviation == null ? "—" : `${p.deviation >= 0 ? "+" : ""}${(p.deviation * 100).toFixed(1)}%`}
                    </td>
                    <td className="px-4 py-3 text-right tabular">{usd(p.reserveUsd)}</td>
                    <td className="px-4 py-3 text-right tabular">{usd(p.volume24hUsd)}</td>
                    <td className="px-4 py-3 text-right tabular">{age(p.ageHours)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.flags.map((f) => (
                          <span
                            key={f}
                            title={FLAG_TEXT[f]}
                            className={cn("rounded-full px-2 py-0.5 text-[11px]", SEVERE.has(f) ? "bg-destructive/12 text-destructive" : "bg-muted text-muted-foreground")}
                          >
                            {SHORT[f]}
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4 text-sm text-muted-foreground">
            <ul className="max-w-3xl list-disc space-y-1 pl-5">
              {(Object.keys(FLAG_TEXT) as PoolFlag[]).map((f) => (
                <li key={f}>
                  <span className="font-medium text-foreground">{SHORT[f]}</span>: {FLAG_TEXT[f]}.
                </li>
              ))}
              <li>
                High-risk = a meme pair that is also fresh, thin, churned, pumped or off-price. Scan: CoinGecko <code>/onchain/pools/megafilter</code> with{" "}
                <code>quote_token_preset=rwa_stock</code>, top 24h volume and newest pools, {formatAgo(w.generatedAt)}. Not investment advice.
              </li>
            </ul>
            <CoinGeckoAttribution />
          </div>
        </>
      )}
    </div>
  );
}
