import "server-only";
import { barsFromChart, gradeWindows, median, summarize, type Bar, type GradedWindow, type LedgerStats } from "@/lib/ledger";
import type { ResponseMeta, TokenRepresentation } from "@/lib/types";
import { CgError, cgGet, hasCgKey } from "./coingecko";
import type { CgMarketChart } from "./cg-types";
import { getDailyBars } from "./reference";
import { unstable_cache } from "next/cache";
import { serveSnapshot } from "./snapshot";
import { getPassport, listRwas, tokensFor } from "./rwa";

export const CHART = (coinId: string) => `/coins/${coinId}/market_chart`;
const DAYS = 90;

/** A token's hourly USD price for the last 90 days (~2,160 points), from CoinGecko. */
export async function tokenHistory(coinId: string): Promise<{ bars: Bar[]; meta: ResponseMeta }> {
  const r = await cgGet<CgMarketChart>(CHART(coinId), { vs_currency: "usd", days: String(DAYS) }, { revalidate: 0 });
  return { bars: barsFromChart(r.data.prices), meta: r.meta };
}

export interface TokenLedger {
  coinId: string;
  symbol: string | null;
  issuer: string | null;
  stats: LedgerStats;
  /** Every graded closed window, oldest first. */
  windows: GradedWindow[];
  evidence: ResponseMeta;
}

export interface AssetLedger {
  rwaId: string;
  symbol: string;
  name: string;
  tokens: TokenLedger[];
  /** Number of daily share bars used as the reopen reference (outside CoinGecko). */
  sessions: number;
}

async function gradeAsset(rwaId: string, symbol: string, name: string, tokens: TokenRepresentation[], maxTokens: number): Promise<AssetLedger> {
  const sessions = (await getDailyBars(symbol, "6mo", 0)).filter((b) => Date.parse(b.at) > Date.now() - (DAYS + 5) * 86_400_000);
  // Solana deployments first (the network AfterBell checks exits on), then by market cap.
  const top = tokens
    .filter((t) => t.price != null)
    .sort((a, b) => Number(b.chains.includes("solana")) - Number(a.chains.includes("solana")) || (b.marketCap ?? 0) - (a.marketCap ?? 0))
    .slice(0, maxTokens);
  const graded = await Promise.allSettled(
    top.map(async (t) => {
      const h = await tokenHistory(t.coinId);
      const { windows, unit } = gradeWindows(h.bars, sessions);
      return { coinId: t.coinId, symbol: t.symbol, issuer: t.issuer?.name ?? null, stats: summarize(windows, unit), windows, evidence: h.meta } satisfies TokenLedger;
    })
  );
  return {
    rwaId,
    symbol,
    name,
    tokens: graded.flatMap((g) => (g.status === "fulfilled" && g.value.stats.windows > 0 ? [g.value] : [])),
    sessions: sessions.length,
  };
}

/**
 * Reopen Ledger for one asset's most valuable priced tokens, cached a day.
 * History calls skip the per-fetch data cache: on Workers' free plan every
 * cache read/write is a subrequest too (50 per invocation), so the graded
 * result is the only thing cached.
 */
export const getAssetLedger = unstable_cache(buildAssetLedger, ["asset-ledger-v1"], { revalidate: 86_400 });

async function buildAssetLedger(rwaId: string, maxTokens = 4): Promise<AssetLedger> {
  const p = await getPassport(rwaId);
  return gradeAsset(p.profile.rwaId, p.profile.symbol, p.profile.name, p.tokens, maxTokens);
}

export interface LedgerBasket {
  /** When the served snapshot was built, and whether it met its freshness target (set when served). */
  builtAt?: string;
  fresh?: boolean;
  live: boolean;
  assets: AssetLedger[];
  headline: {
    tokens: number;
    weekendWindows: number;
    /** Median, across weekend windows, of what off-hours buyers paid over the reopen (bps). */
    weekendPremiumBps: number | null;
    /** Median absolute miss vs the reopen on weekends (bps). */
    weekendAbsErrorBps: number | null;
    /** Share of weekend windows where the token predicted the reopen better than Friday's close. */
    beatCloseRate: number | null;
  };
  byIssuer: { issuer: string; windows: number; medianAbsErrorBps: number | null }[];
  generatedAt: string;
}

/**
 * The headline basket: top-ranked stock RWAs, plus Tesla (the hero check's asset, so its
 * own history can calibrate its band). About 25 upstream calls
 * (Workers allow 50 per invocation), so it is built by the
 * scheduled refresh after each US open and served as a snapshot.
 */
export const LEDGER_SNAPSHOT = "ledger-basket";
const ALWAYS_GRADED = ["tesla"];
export async function getLedgerBasket(): Promise<LedgerBasket & { builtAt: string; fresh: boolean }> {
  const s = await serveSnapshot(LEDGER_SNAPSHOT, () => buildLedgerBasket());
  if (!s) throw new CgError("unavailable", "Ledger snapshot unavailable", "/coins/{id}/market_chart");
  return { ...s.data, builtAt: s.builtAt, fresh: s.fresh };
}

export async function buildLedgerBasket(size = 6): Promise<LedgerBasket> {
  const empty = { tokens: 0, weekendWindows: 0, weekendPremiumBps: null, weekendAbsErrorBps: null, beatCloseRate: null };
  if (!hasCgKey()) return { live: false, assets: [], headline: empty, byIssuer: [], generatedAt: new Date().toISOString() };
  const list = await listRwas({ assetType: "stock", limit: size, revalidate: 0 });
  const ids = [...new Set([...list.rows.map((r) => r.rwaId), ...ALWAYS_GRADED])];
  const byId = await tokensFor(ids);
  const assets = (
    await Promise.allSettled(
      ids.flatMap((id) => {
        const a = byId.get(id);
        return a ? [gradeAsset(id, a.symbol, a.name, a.tokens, 2)] : [];
      })
    )
  ).flatMap((a) => (a.status === "fulfilled" && a.value.tokens.length ? [a.value] : []));
  // A rate-limited, half-built basket must not be cached for six hours: fail so the next visit retries.
  if (assets.length < Math.ceil(ids.length / 2)) throw new CgError("unavailable", `Only ${assets.length} of ${ids.length} assets graded`, "/coins/{id}/market_chart");

  const tokens = assets.flatMap((a) => a.tokens);
  const weekend = tokens.flatMap((t) => t.windows).filter((w) => w.kind === "weekend");
  const issuers = new Map<string, number[]>();
  for (const t of tokens) {
    const k = t.issuer ?? "Unknown issuer";
    issuers.set(k, [...(issuers.get(k) ?? []), ...t.windows.filter((w) => w.kind === "weekend").map((w) => Math.abs(w.medianPremiumBps))]);
  }
  return {
    live: true,
    assets,
    headline: {
      tokens: tokens.length,
      weekendWindows: weekend.length,
      weekendPremiumBps: median(weekend.map((w) => w.medianPremiumBps)),
      weekendAbsErrorBps: median(weekend.map((w) => Math.abs(w.medianPremiumBps))),
      beatCloseRate: weekend.length ? weekend.filter((w) => w.tokenBeatClose).length / weekend.length : null,
    },
    byIssuer: [...issuers].map(([issuer, xs]) => ({ issuer, windows: xs.length, medianAbsErrorBps: median(xs) })).sort((a, b) => (a.medianAbsErrorBps ?? 1e9) - (b.medianAbsErrorBps ?? 1e9)),
    generatedAt: new Date().toISOString(),
  };
}
