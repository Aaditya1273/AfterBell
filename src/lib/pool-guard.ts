/**
 * Pool Guard: which onchain pools of a tokenized stock are honest exits, and which are traps.
 * A pool that pairs the token with a meme coin pays a seller in that meme coin, and a thin,
 * fresh one is where a weekend squeeze happens (buy up the pool's supply, print a fake price).
 * Pure functions over normalized pools; the CoinGecko calls live in src/lib/api/.
 */

/** Solana mints that count as cash on the other side of a pool: USDC, USDT, wSOL, PYUSD, USDG, USD1. */
export const CASH_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
  "So11111111111111111111111111111111111111112",
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
  "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH",
  "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB",
]);

export type Counter = "cash" | "stock" | "other";
export type PoolFlag = "meme_pair" | "lookalike" | "fresh" | "thin" | "off_price" | "churn" | "pumped";

export interface GuardPool {
  address: string;
  name: string;
  dex: string | null;
  /** The tokenized stock's mint in this pool, and its USD price here. */
  stockMint: string;
  stockPrice: number | null;
  counterMint: string;
  counterSymbol: string | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  createdAt: string | null;
}

export interface GuardedPool extends GuardPool {
  counter: Counter;
  /** Stock price here vs the reference, as a fraction (+ = this pool prices the stock higher). */
  deviation: number | null;
  ageHours: number | null;
  flags: PoolFlag[];
}

export const FRESH_HOURS = 72;
export const THIN_USD = 10_000;
export const OFF_PRICE = 0.03;
/** 24h volume over reserve: a pool turned over this many times a day is being churned, not used. */
export const CHURN = 20;
export const PUMPED_PCT = 100;

export const FLAG_TEXT: Record<PoolFlag, string> = {
  meme_pair: "pays in a meme coin, not cash",
  lookalike: "other side uses a stock ticker but isn't a tokenized stock",
  fresh: `created under ${FRESH_HOURS}h ago`,
  thin: `under $${THIN_USD.toLocaleString("en-US")} in the pool`,
  off_price: `prices the stock over ${OFF_PRICE * 100}% from the deep pools`,
  churn: `24h volume over ${CHURN}× its reserve`,
  pumped: `moved over ${PUMPED_PCT}% in 24h`,
};

/**
 * Classify each pool against a reference price (the deep cash pools, or CoinGecko's price).
 * `known.isStock(mint)`: a known tokenized-stock mint. `known.isTicker(symbol)`: a listed stock's ticker.
 */
export function guardPools(
  pools: GuardPool[],
  reference: number | null,
  known: { isStock: (mint: string) => boolean; isTicker: (symbol: string) => boolean },
  now = Date.now()
): GuardedPool[] {
  return pools.map((p) => {
    const counter: Counter = CASH_MINTS.has(p.counterMint) ? "cash" : known.isStock(p.counterMint) ? "stock" : "other";
    const ageHours = p.createdAt ? (now - Date.parse(p.createdAt)) / 3_600_000 : null;
    const deviation = reference && p.stockPrice ? p.stockPrice / reference - 1 : null;
    const flags: PoolFlag[] = [];
    if (counter === "other") flags.push("meme_pair");
    if (counter === "other" && p.counterSymbol && known.isTicker(p.counterSymbol.trim().toUpperCase().replace(/X$/, ""))) flags.push("lookalike");
    if (ageHours != null && ageHours < FRESH_HOURS) flags.push("fresh");
    if (p.reserveUsd != null && p.reserveUsd < THIN_USD) flags.push("thin");
    if (deviation != null && Math.abs(deviation) > OFF_PRICE) flags.push("off_price");
    if (p.reserveUsd && p.volume24hUsd != null && p.volume24hUsd / p.reserveUsd > CHURN) flags.push("churn");
    if (p.priceChange24hPct != null && Math.abs(p.priceChange24hPct) > PUMPED_PCT) flags.push("pumped");
    return { ...p, counter, deviation, ageHours, flags };
  });
}

/** Reserve-weighted median of the stock's price across cash pools: what a seller actually gets. */
export function cashReference(pools: GuardPool[]): number | null {
  const xs = pools
    .filter((p) => CASH_MINTS.has(p.counterMint) && p.stockPrice != null && p.reserveUsd != null && p.reserveUsd > 0)
    .map((p) => ({ v: p.stockPrice!, w: p.reserveUsd! }))
    .sort((a, b) => a.v - b.v);
  const total = xs.reduce((n, x) => n + x.w, 0);
  let acc = 0;
  for (const x of xs) if ((acc += x.w) >= total / 2) return x.v;
  return null;
}

/** A pool is a trap when it pays in a meme coin and is also fresh, thin, off-price, churned or pumped. */
export const isTrap = (p: GuardedPool) => p.flags.includes("meme_pair") && p.flags.some((f) => f !== "meme_pair" && f !== "lookalike");
/** Exit depth counts only pools that pay cash (or another tokenized stock is not an exit either). */
export const isExit = (p: GuardedPool) => p.counter === "cash";

export interface GuardSummary {
  pools: number;
  cashPools: number;
  memePools: number;
  traps: number;
  offPrice: number;
  /** USD sitting in meme-paired pools: liquidity that looks like depth but isn't an exit. */
  memeReserveUsd: number;
  worst: GuardedPool | null;
}

export function summarizeGuard(pools: GuardedPool[]): GuardSummary {
  const meme = pools.filter((p) => p.counter === "other");
  const traps = pools.filter(isTrap);
  const rank = (p: GuardedPool) => p.flags.length * 1e12 + (p.volume24hUsd ?? 0);
  return {
    pools: pools.length,
    cashPools: pools.filter(isExit).length,
    memePools: meme.length,
    traps: traps.length,
    offPrice: pools.filter((p) => p.flags.includes("off_price")).length,
    memeReserveUsd: meme.reduce((n, p) => n + (p.reserveUsd ?? 0), 0),
    worst: [...traps].sort((a, b) => rank(b) - rank(a))[0] ?? null,
  };
}
