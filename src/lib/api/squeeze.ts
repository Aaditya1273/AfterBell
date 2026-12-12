import "server-only";
import { guardPools, isTrap, type GuardedPool } from "@/lib/pool-guard";
import { makeReceipt } from "@/lib/receipt";
import type { EvidenceReceipt } from "@/lib/types";
import { cgGet } from "./coingecko";
import type { CgCoinMarket, CgPoolsResponse } from "./cg-types";
import { BY_MINT, KNOWN } from "./coverage-index";
import { toGuardPools } from "./dex";

export const MEGAFILTER = "/onchain/pools/megafilter";
/** ponytail: 3 megafilter pages (60 pools: top volume + newest); deeper scans cost a call per 20 pools. */
const SCANS: Record<string, string>[] = [
  { sort: "h24_volume_usd_desc", page: "1" },
  { sort: "h24_volume_usd_desc", page: "2" },
  { sort: "pool_created_at_desc", page: "1" },
];

export interface SqueezePool extends GuardedPool {
  rwaId: string | null;
  asset: string | null;
  stockSymbol: string | null;
  trap: boolean;
  url: string;
}

export interface SqueezeWatch {
  network: "solana";
  scanned: number;
  traps: number;
  /** 24h USD volume through trap pools. */
  trapVolume24hUsd: number;
  /** Tokenized stocks with at least one trap pool. */
  stocksTargeted: number;
  pools: SqueezePool[];
  receipt: EvidenceReceipt;
  generatedAt: string;
}

/**
 * Squeeze Watch: every Solana pool that pairs a meme coin against a tokenized stock (CoinGecko megafilter,
 * quote_token_preset=rwa_stock), each checked by Pool Guard against CoinGecko's price for that stock token.
 */
export async function squeezeWatch(): Promise<SqueezeWatch> {
  const pages = await Promise.all(
    SCANS.map((s) => cgGet<CgPoolsResponse>(MEGAFILTER, { networks: "solana", quote_token_preset: "rwa_stock", include: "base_token,quote_token,dex", ...s }, { revalidate: 300 }))
  );
  const seen = new Set<string>();
  const raw = pages.flatMap((r) =>
    (r.data.data ?? []).flatMap((p) => {
      const mint = p.relationships?.quote_token?.data?.id?.replace(/^solana_/, "") ?? "";
      if (!p.attributes?.address || seen.has(p.attributes.address)) return [];
      seen.add(p.attributes.address);
      return toGuardPools({ data: [p], included: r.data.included }, mint);
    })
  );

  // The stock token's own CoinGecko price is the reference each pool is held to: one batched call.
  const ids = [...new Set(raw.flatMap((p) => BY_MINT.get(p.stockMint)?.coinId ?? []))];
  const prices = ids.length
    ? await cgGet<CgCoinMarket[]>("/coins/markets", { vs_currency: "usd", ids: ids.join(","), per_page: "250" }, { revalidate: 300 })
        .then((r) => new Map(r.data.map((c) => [c.id, c.current_price ?? null] as const)))
        .catch(() => new Map<string, number | null>())
    : new Map<string, number | null>();

  const pools: SqueezePool[] = raw
    .map((p) => {
      const hit = BY_MINT.get(p.stockMint);
      const [g] = guardPools([p], (hit && prices.get(hit.coinId)) ?? null, KNOWN);
      return { ...g, rwaId: hit?.rwaId ?? null, asset: hit?.asset ?? null, stockSymbol: hit?.symbol ?? null, trap: isTrap(g), url: `https://www.geckoterminal.com/solana/pools/${p.address}` };
    })
    .sort((a, b) => Number(b.trap) - Number(a.trap) || b.flags.length - a.flags.length || (b.volume24hUsd ?? 0) - (a.volume24hUsd ?? 0));

  const traps = pools.filter((p) => p.trap);
  return {
    network: "solana",
    scanned: pools.length,
    traps: traps.length,
    trapVolume24hUsd: traps.reduce((n, p) => n + (p.volume24hUsd ?? 0), 0),
    stocksTargeted: new Set(traps.map((p) => p.stockMint)).size,
    pools,
    receipt: makeReceipt(pages[0].meta, { label: "Solana pools quoted in a tokenized stock (megafilter, rwa_stock)", field: "data.length", value: pages[0].data.data?.length ?? 0 }),
    generatedAt: new Date().toISOString(),
  };
}
