import "server-only";
import { makeReceipt } from "@/lib/receipt";
import type { DataMode, IssuerSummary, Passport, ResponseMeta, RwaIdentity, RwaListRow } from "@/lib/types";
import { getReference } from "./reference";
import { mixedUnits } from "@/lib/verdict";
import { SESSION_BOUND } from "@/lib/session";
import { CgError, cgGet } from "./coingecko";
import type { CgCoinMarket, CgIssuerDetail, CgIssuerListItem, CgRwaDetail, CgRwaListItem, CgRwaMarketItem } from "./cg-types";
import { normalizeAggregate, normalizeIdentity, normalizeIssuer, normalizeListRow, normalizeProfile, normalizeTokens, rankSearchResults } from "./normalizers";

export const RWA = {
  list: "/rwas/list",
  markets: "/rwas/markets",
  detail: (id: string) => `/rwas/${id}`,
  issuersList: "/rwas/issuers/list",
  issuer: (id: string) => `/rwas/issuers/${id}`,
  coinMarkets: "/coins/markets",
} as const;

export const dataMode = (): DataMode => "live";

/** CoinGecko IDs are lower-case slugs. Anything else is rejected before it reaches the API. */
export const ID = /^[a-z0-9][a-z0-9-]{0,99}$/;
const assertId = (id: string, endpoint: string) => {
  if (!ID.test(id)) throw new CgError("bad_request", "Invalid CoinGecko ID", endpoint);
};

/* ------------------------------------------------------------------ search */

export interface SearchResult {
  mode: DataMode;
  results: RwaIdentity[];
  meta: ResponseMeta | null;
}

/** Rank by tokenized market cap, from the first page of /rwas/markets (cached 15 min). */
async function rankIndex(): Promise<Map<string, number>> {
  const r = await cgGet<CgRwaMarketItem[]>(RWA.markets, { order: "market_cap_desc", per_page: "250", page: "1" }, { revalidate: 900 });
  return new Map(r.data.map((x, i) => [x.id, i + 1]));
}

/** Every RWA CoinGecko knows (~1,900, cached a day), ranked where it has a tokenized market. */
export async function searchRwa(query: string): Promise<SearchResult> {
  const q = query.trim();
  if (!q) return { mode: "live", results: [], meta: null };
  const [list, ranks] = await Promise.all([
    cgGet<CgRwaListItem[]>(RWA.list, {}, { revalidate: 86_400 }),
    rankIndex().catch(() => new Map<string, number>()),
  ]);
  const rows = list.data.map((x) => normalizeIdentity(x, ranks.get(x.id) ?? null, ranks.has(x.id) ? true : null));
  return { mode: "live", results: rankSearchResults(rows, q), meta: list.meta };
}

/* ---------------------------------------------------------------- issuers */

export async function listIssuers(): Promise<{ mode: DataMode; issuers: IssuerSummary[]; meta: ResponseMeta }> {
  const r = await cgGet<CgIssuerListItem[]>(RWA.issuersList, {}, { revalidate: 3600 });
  return { mode: "live", issuers: r.data.map((i) => normalizeIssuer(i)), meta: r.meta };
}

export async function getIssuer(issuerId: string): Promise<{ mode: DataMode; data: CgIssuerDetail; meta: ResponseMeta }> {
  assertId(issuerId, RWA.issuer(issuerId));
  const r = await cgGet<CgIssuerDetail>(RWA.issuer(issuerId), {}, { revalidate: 900 });
  return { mode: "live", data: r.data, meta: r.meta };
}

/* ------------------------------------------------------------- passport */

async function fetchDetail(rwaId: string, revalidate = 60) {
  assertId(rwaId, "/rwas/{id}");
  return cgGet<CgRwaDetail>(RWA.detail(rwaId), { tokens: "true", tokenized_market_data: "true" }, { revalidate });
}

/** Prices, market caps and logos of many tokens in one call (sorted IDs, so the cache key is stable). */
async function fetchTokenMarkets(coinIds: string[], revalidate = 60) {
  if (!coinIds.length) return null;
  const ids = [...new Set(coinIds)].sort().slice(0, 250).join(",");
  return cgGet<CgCoinMarket[]>(RWA.coinMarkets, { vs_currency: "usd", ids, per_page: "250" }, { revalidate });
}

/**
 * Everything the Passport page needs, in two CoinGecko calls: the RWA with its
 * tokens and tokenized aggregate, then one batched /coins/markets for every token's price.
 * The listed-share reference (outside CoinGecko) loads in parallel.
 */
export async function getPassport(rwaId: string): Promise<Passport> {
  const detail = await fetchDetail(rwaId);
  const raw = detail.data;
  const profile = normalizeProfile(raw);
  const referenceP = SESSION_BOUND.has(profile.assetType) ? getReference(profile.symbol) : Promise.resolve(null);

  const warnings: string[] = [];
  const responses: ResponseMeta[] = [detail.meta];
  const markets = await fetchTokenMarkets((raw.tokens ?? []).map((t) => t.id)).catch(() => {
    warnings.push("Token prices unavailable: CoinGecko /coins/markets did not respond.");
    return null;
  });
  if (markets) responses.push(markets.meta);

  const tokens = normalizeTokens(raw, markets);
  if (mixedUnits(tokens.map((t) => t.price))) {
    warnings.push("Token prices sit on different unit scales, so the tokenized average blends units. Treat the aggregate as indicative; check each token.");
  }
  const issuers = [...new Map(tokens.flatMap((t) => (t.issuer ? [[t.issuer.id, t.issuer] as const] : []))).values()].map((i) => ({
    id: i.id,
    name: i.name,
    numTokens: tokens.filter((t) => t.issuer?.id === i.id).length,
    active: null,
    website: null,
  }));

  return {
    mode: "live",
    // ponytail: token and aggregate figures are USD only; convert in the UI if other currencies return.
    currency: "USD",
    profile,
    identityReceipt: makeReceipt(detail.meta, { label: "RWA ID", field: "id", value: raw.id, rwaId: raw.id, identifier: { type: "rwa_id", value: raw.id } }),
    aggregate: normalizeAggregate(raw, detail.meta),
    tokens,
    tradfi: [],
    reference: await referenceP,
    issuers,
    chains: [...new Set(tokens.flatMap((t) => t.chains))],
    warnings,
    responses,
  };
}

/* ----------------------------------------------------------------- lists */

export async function listRwas(opts: { currency?: string; assetType?: string; limit?: number; revalidate?: number }): Promise<{ mode: DataMode; rows: RwaListRow[]; currency: string; meta: ResponseMeta }> {
  const r = await cgGet<CgRwaMarketItem[]>(
    RWA.markets,
    { asset_type: opts.assetType, order: "market_cap_desc", per_page: String(opts.limit ?? 100), page: "1" },
    { revalidate: opts.revalidate ?? 120 }
  );
  return { mode: "live", rows: r.data.map((x, i) => normalizeListRow(x, opts.assetType ? null : i + 1)), currency: "USD", meta: r.meta };
}

/** Snapshot quotes for many saved assets in one call. */
export async function quoteSnapshots(rwaIds: string[]) {
  const ids = rwaIds.filter((id) => ID.test(id));
  const r = await cgGet<CgRwaMarketItem[]>(RWA.markets, { ids: ids.join(","), per_page: "250" }, { revalidate: 60 });
  return { mode: "live" as DataMode, rows: r.data.map((x) => normalizeListRow(x, null)), currency: "USD", meta: r.meta };
}

/** Metadata only (one call), for /api/rwa/info. */
export async function getProfile(rwaId: string) {
  const d = await fetchDetail(rwaId);
  return { mode: "live" as DataMode, profile: normalizeProfile(d.data), meta: d.meta };
}

/**
 * Tokens (priced, with contracts) for several assets: one detail call each, one batched price call. For the ledger basket,
 * which runs once per scheduled build: it skips the data cache, because on Workers every cache read and write is a subrequest too.
 */
export async function tokensFor(rwaIds: string[]): Promise<Map<string, { symbol: string; name: string; tokens: Passport["tokens"] }>> {
  const details = (await Promise.allSettled(rwaIds.map((id) => fetchDetail(id, 0)))).flatMap((s) => (s.status === "fulfilled" ? [s.value.data] : []));
  const markets = await fetchTokenMarkets(details.flatMap((d) => (d.tokens ?? []).map((t) => t.id)), 0).catch(() => null);
  return new Map(details.map((d) => [d.id, { symbol: d.symbol.toUpperCase(), name: d.name, tokens: normalizeTokens(d, markets) }]));
}
