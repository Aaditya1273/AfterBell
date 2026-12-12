/**
 * Pure functions: raw CoinGecko payloads → stable internal types.
 * No I/O here, so everything is unit-tested in tests/normalizers.test.ts.
 */
import { makeReceipt } from "@/lib/receipt";
import type { AggregateQuote, AssetType, IssuerSummary, ResponseMeta, RwaIdentity, RwaListRow, RwaProfile, TokenRepresentation } from "@/lib/types";
import type { CgCoinMarket, CgIssuerListItem, CgRwaDetail, CgRwaListItem, CgRwaMarketItem, CgRwaToken } from "./cg-types";

const ASSET_TYPES: AssetType[] = ["stock", "commodity", "currency", "government_security", "etf", "real_estate"];

export function normalizeAssetType(raw: string | null | undefined): AssetType {
  const t = (raw ?? "").toLowerCase() as AssetType;
  return ASSET_TYPES.includes(t) ? t : "unknown";
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** CoinGecko RWA symbols come lower-case on some endpoints; tickers read upper-case. */
const ticker = (s: string) => s.toUpperCase();

export function normalizeIdentity(raw: CgRwaListItem, rank: number | null = null, hasTokens: boolean | null = null): RwaIdentity {
  return {
    rwaId: raw.id,
    name: str(raw.name) ?? ticker(raw.symbol),
    symbol: ticker(raw.symbol),
    slug: raw.id,
    assetType: normalizeAssetType(raw.asset_type),
    rank,
    hasTokens,
  };
}

export function normalizeProfile(raw: CgRwaDetail, rank: number | null = null): RwaProfile {
  return {
    ...normalizeIdentity(raw, rank, Array.isArray(raw.tokens) ? raw.tokens.length > 0 : null),
    description: null,
    logo: str(raw.image?.large) ?? str(raw.image?.small),
    website: null,
    facts: [],
  };
}

/** Tokenized aggregate (USD) with a receipt per figure, from /rwas/{id}. */
export function normalizeAggregate(raw: CgRwaDetail, meta: ResponseMeta): AggregateQuote | null {
  const m = raw.tokenized_market_data;
  if (!m) return null;
  const r = (label: string, key: keyof typeof m, value: unknown) =>
    makeReceipt(meta, { label, field: `tokenized_market_data.${String(key)}`, value, rwaId: raw.id, identifier: { type: "rwa_id", value: raw.id }, sourceTimestamp: m.last_updated });
  return {
    averageTokenizedPrice: num(m.current_price),
    tokenizedMarketCap: num(m.market_cap),
    tokenizedVolume24h: num(m.total_volume),
    lastUpdated: str(m.last_updated),
    receipts: {
      averageTokenizedPrice: r("Average tokenized price", "current_price", m.current_price),
      tokenizedMarketCap: r("Tokenized market cap", "market_cap", m.market_cap),
      tokenizedVolume24h: r("Tokenized 24h volume", "total_volume", m.total_volume),
    },
  };
}

/** Onchain deployments with an address, Solana first. */
export function contractsOf(t: CgRwaToken): { platform: string; address: string }[] {
  return Object.entries(t.platforms ?? {})
    .flatMap(([platform, address]) => (str(address) ? [{ platform, address: address!.trim() }] : []))
    .sort((a, b) => Number(b.platform === "solana") - Number(a.platform === "solana"));
}

/**
 * One TokenRepresentation per token the RWA lists, priced from /coins/markets.
 * A token CoinGecko returned no market for keeps price null (never 0).
 */
export function normalizeTokens(raw: CgRwaDetail, markets: { data: CgCoinMarket[]; meta: ResponseMeta } | null): TokenRepresentation[] {
  const byId = new Map((markets?.data ?? []).map((m, i) => [m.id, { m, i }]));
  return (raw.tokens ?? []).map((t) => {
    const hit = byId.get(t.id);
    const contracts = contractsOf(t);
    const price = num(hit?.m.current_price);
    return {
      coinId: t.id,
      name: str(t.name) ?? str(hit?.m.name),
      symbol: str(t.symbol)?.toUpperCase() ?? str(hit?.m.symbol)?.toUpperCase() ?? null,
      price,
      marketCap: num(hit?.m.market_cap),
      volume24h: num(hit?.m.total_volume),
      currency: "USD",
      issuer: str(t.issuer_details?.id) ? { id: t.issuer_details!.id!, name: str(t.issuer_details!.name) ?? t.issuer_details!.id! } : null,
      chains: contracts.map((c) => c.platform),
      contracts,
      logo: str(hit?.m.image),
      priceReceipt:
        hit && markets
          ? makeReceipt(markets.meta, {
              label: `${str(t.symbol)?.toUpperCase() ?? t.id} price`,
              field: `[${hit.i}].current_price`,
              value: price,
              rwaId: raw.id,
              identifier: { type: "coin_id", value: t.id },
              sourceTimestamp: hit.m.last_updated,
            })
          : null,
    };
  });
}

export function normalizeIssuer(raw: CgIssuerListItem, numTokens: number | null = null): IssuerSummary {
  return { id: raw.id, name: str(raw.name) ?? raw.id, numTokens, active: null, website: null };
}

export function normalizeListRow(item: CgRwaMarketItem, rank: number | null): RwaListRow {
  const m = item.tokenized_market_data;
  return {
    ...normalizeIdentity(item, rank, m ? true : null),
    averageTokenizedPrice: num(m?.current_price),
    tokenizedMarketCap: num(m?.market_cap),
    tokenizedVolume24h: num(m?.total_volume),
    tokenCount: null,
  };
}

/**
 * Rank RWA rows for a search query: exact symbol, then symbol prefix,
 * then name/slug match. Ties break on rank (tokenized market cap).
 */
export function rankSearchResults(items: RwaIdentity[], query: string, limit = 8): RwaIdentity[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const score = (a: RwaIdentity): number => {
    const sym = a.symbol.toLowerCase();
    const name = a.name.toLowerCase();
    if (sym === q) return 0;
    if (sym.startsWith(q)) return 1;
    if (name.startsWith(q)) return 2;
    if (name.includes(q) || (a.slug ?? "").includes(q.replace(/\s+/g, "-"))) return 3;
    return -1;
  };
  const seen = new Set<string>();
  return items
    .map((a) => ({ a, s: score(a) }))
    .filter(({ a, s }) => s >= 0 && !seen.has(a.rwaId) && seen.add(a.rwaId))
    .sort((x, y) => x.s - y.s || (x.a.rank ?? 1e9) - (y.a.rank ?? 1e9))
    .slice(0, limit)
    .map(({ a }) => a);
}
