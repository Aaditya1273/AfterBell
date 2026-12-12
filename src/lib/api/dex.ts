import "server-only";
import { makeReceipt } from "@/lib/receipt";
import type { EvidenceReceipt } from "@/lib/types";
import { cgGet } from "./coingecko";
import type { CgPool, CgPoolsResponse } from "./cg-types";
import { cashReference, guardPools, isExit, summarizeGuard, type GuardedPool, type GuardPool, type GuardSummary } from "@/lib/pool-guard";
import { KNOWN } from "./coverage-index";

export const TOKEN_POOLS = (network: string, address: string) => `/onchain/networks/${network}/tokens/${address}/pools`;
/** ponytail: sums the 3 deepest pools on one chain as constant-product depth; concentrated-liquidity ranges can be deeper or thinner. */
const ROUTED_POOLS = 3;

/** CoinGecko asset-platform ID → onchain network ID. Solana first: it is where most tokenized-stock liquidity trades. */
export const NETWORK: Record<string, string> = {
  solana: "solana",
  ethereum: "eth",
  "binance-smart-chain": "bsc",
  base: "base",
  "arbitrum-one": "arbitrum",
};

export interface TokenDepth {
  /** USD liquidity of the deepest pools on the token's chain, summed (what a router can reach). */
  liquidityUsd: number | null;
  pools: number;
  /** How many pools that sum covers. */
  poolsUsed: number;
  /** 24h USD volume of the deepest pool; 0 means its price hasn't been traded on for a day. */
  volume24hUsd: number | null;
  venue: string | null;
  /** The deepest pool, for a link and for the bell-gap chart. */
  pool: { address: string; name: string | null } | null;
  network: string | null;
  receipt: EvidenceReceipt | null;
  /** Pool Guard over every pool seen (Solana only): which are cash exits, which pair the stock with meme coins. */
  guard: GuardSummary | null;
  guarded: GuardedPool[];
}

const asNum = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/** "raydium-clmm" → "Raydium CLMM". */
const ACRONYM = new Set(["clmm", "cpmm", "amm", "dlmm", "damm", "v2", "v3", "v4", "cp"]);
export const dexName = (id: string | undefined) =>
  id ? id.split("-").map((w) => (ACRONYM.has(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1))).join(" ") : null;

const mintOf = (id: string | undefined) => (id ? id.slice(id.indexOf("_") + 1) : "");

/** CoinGecko pools → Pool Guard's shape, from the side of the stock token `mint`. */
export function toGuardPools(r: CgPoolsResponse, mint: string): GuardPool[] {
  const sym = new Map((r.included ?? []).map((t) => [mintOf(t.id), t.attributes?.symbol ?? null] as const));
  return (r.data ?? []).flatMap((p) => {
    const a = p.attributes;
    const base = mintOf(p.relationships?.base_token?.data?.id);
    const quote = mintOf(p.relationships?.quote_token?.data?.id);
    if (!a?.address || (base !== mint && quote !== mint)) return [];
    const isBase = base === mint;
    const counterMint = isBase ? quote : base;
    return [
      {
        address: a.address,
        name: a.name ?? "",
        dex: dexName(p.relationships?.dex?.data?.id),
        stockMint: mint,
        stockPrice: asNum(isBase ? a.base_token_price_usd : a.quote_token_price_usd),
        counterMint,
        counterSymbol: sym.get(counterMint) ?? null,
        reserveUsd: asNum(a.reserve_in_usd),
        volume24hUsd: asNum(a.volume_usd?.h24),
        priceChange24hPct: asNum(a.price_change_percentage?.h24),
        createdAt: a.pool_created_at ?? null,
      },
    ];
  });
}

/**
 * Exit depth for one token from CoinGecko onchain pools: its Solana deployment when it has one
 * (one call, cached 5 minutes), else its first deployment on another supported network.
 */
export async function tokenDepth(contracts: { platform: string; address: string }[]): Promise<TokenDepth> {
  const c = contracts.find((x) => x.platform === "solana") ?? contracts.find((x) => NETWORK[x.platform]);
  const none: TokenDepth = { liquidityUsd: null, pools: 0, poolsUsed: 0, volume24hUsd: null, venue: null, pool: null, network: null, receipt: null, guard: null, guarded: [] };
  if (!c) return none;
  const network = NETWORK[c.platform];
  const r = await cgGet<CgPoolsResponse>(TOKEN_POOLS(network, c.address), { page: "1", include: "base_token,quote_token" }, { revalidate: 300 });
  const pools = r.data.data ?? [];
  // Pool Guard (Solana): a pool that pays in a meme coin isn't an exit, so it never counts as depth.
  const gp = network === "solana" ? toGuardPools(r.data, c.address) : [];
  const guarded = guardPools(gp, cashReference(gp), KNOWN);
  const exits = network === "solana" ? new Set(guarded.filter(isExit).map((p) => p.address)) : null;
  // Routers split an order across pools on the same chain, so depth = the deepest few pools together.
  const top = pools
    .map((p, i) => ({ p, i, liq: exits && !exits.has(p.attributes?.address ?? "") ? null : asNum(p.attributes?.reserve_in_usd) }))
    .filter((x): x is { p: CgPool; i: number; liq: number } => x.liq != null && x.liq > 0)
    .sort((a, b) => b.liq - a.liq)
    .slice(0, ROUTED_POOLS);
  const guard = guarded.length ? summarizeGuard(guarded) : null;
  if (!top.length) return { ...none, pools: pools.length, network, guard, guarded };
  const deepest = top[0];
  const liq = top.reduce((n, x) => n + x.liq, 0);
  return {
    liquidityUsd: liq,
    pools: pools.length,
    poolsUsed: top.length,
    volume24hUsd: asNum(deepest.p.attributes?.volume_usd?.h24),
    venue: dexName(deepest.p.relationships?.dex?.data?.id),
    pool: deepest.p.attributes?.address ? { address: deepest.p.attributes.address, name: deepest.p.attributes.name ?? null } : null,
    network,
    guard,
    guarded,
    receipt: makeReceipt(r.meta, {
      label: `Liquidity of the ${top.length} deepest ${network === "solana" ? "Solana cash (USDC/SOL) " : ""}DEX pools (USD)`,
      field: top.map((x) => `data[${x.i}].attributes.reserve_in_usd`).join(" + "),
      value: liq,
    }),
  };
}
