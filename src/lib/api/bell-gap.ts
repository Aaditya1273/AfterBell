import "server-only";
import { barsFromChart, median, type Bar } from "@/lib/ledger";
import { etDay, sessionCloseUtc } from "@/lib/session";
import type { Passport, ResponseMeta } from "@/lib/types";
import { cgGet } from "./coingecko";
import type { CgMarketChart } from "./cg-types";
import { CHART } from "./ledger";
import { getDailyBars, getHourlyBars } from "./reference";

export interface BellGap {
  builtAt?: string;
  fresh?: boolean;
  symbol: string;
  token: { symbol: string; issuer: string | null };
  /** Chart window: from the Friday open to the Monday close. */
  from: string;
  to: string;
  closedAt: string;
  reopenAt: string;
  lastClose: number;
  reopen: number;
  token_path: Bar[];
  share_path: Bar[];
  /** Median weekend token price vs the reopen, bps (+ = weekend buyers overpaid). */
  medianPremiumBps: number;
  /** Friday's close vs the reopen, bps. */
  lastCloseErrorBps: number;
  evidence: ResponseMeta;
}

/**
 * The most recent completed weekend for one asset's largest token on Solana (else its largest):
 * the token's hourly path (CoinGecko market_chart) against the share's (outside CoinGecko).
 */
export async function getBellGap(p: Passport): Promise<BellGap | null> {
  const priced = [...p.tokens].filter((t) => t.price != null).sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));
  const token = priced.find((t) => t.chains.includes("solana")) ?? priced[0];
  if (!token) return null;
  const [k, daily, hourly] = await Promise.all([
    cgGet<CgMarketChart>(CHART(token.coinId), { vs_currency: "usd", days: "14" }, { revalidate: 21_600 }).catch(() => null),
    getDailyBars(p.profile.symbol, "1mo"),
    getHourlyBars(p.profile.symbol),
  ]);
  if (!k || daily.length < 2) return null;
  const bars = barsFromChart(k.data.prices);
  const now = Date.now();

  for (let i = daily.length - 1; i > 0; i--) {
    const prev = daily[i - 1];
    const next = daily[i];
    const closedAt = sessionCloseUtc(etDay(new Date(prev.at))).toISOString();
    if (Date.parse(next.at) - Date.parse(closedAt) < 30 * 3_600_000 || Date.parse(next.at) > now) continue;
    const inside = bars.filter((b) => b.at > closedAt && b.at < next.at).map((b) => b.close);
    if (inside.length < 6) continue;
    const from = prev.at;
    const to = sessionCloseUtc(etDay(new Date(next.at))).toISOString();
    return {
      symbol: p.profile.symbol,
      token: { symbol: token.symbol ?? token.coinId, issuer: token.issuer?.name ?? null },
      from,
      to,
      closedAt,
      reopenAt: next.at,
      lastClose: prev.close,
      reopen: next.open,
      token_path: bars.filter((b) => b.at >= from && b.at <= to),
      share_path: hourly.filter((b) => b.at >= from && b.at <= to),
      medianPremiumBps: Math.round((median(inside)! / next.open - 1) * 10_000),
      lastCloseErrorBps: Math.round((prev.close / next.open - 1) * 10_000),
      evidence: k.meta,
    };
  }
  return null;
}
