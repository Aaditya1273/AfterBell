/**
 * Stable internal types consumed by the UI. Raw CoinGecko shapes live in
 * ./api/cg-types.ts and are converted by ./api/normalizers.ts.
 */

export type DataMode = "live" | "demo";

/** `external`: a reference value from outside CoinGecko (e.g. the listed share price). Never shown as verified. */
export type VerificationStatus = "verified" | "demo" | "unavailable" | "error" | "external";

/** Where a number came from. Every important metric in AfterBell carries one. */
export interface EvidenceReceipt {
  source: "CoinGecko" | "Yahoo Finance";
  /** Endpoint path, e.g. /rwas/tesla */
  endpoint: string;
  /** Query params sent (never includes the API key). */
  params: Record<string, string>;
  identifier?: { type: string; value: string };
  rwaId?: string;
  /** Human label of the field, e.g. "Average tokenized price". */
  label: string;
  /** JSON path of the value inside the response, e.g. tokenized_market_data.market_cap */
  field?: string;
  value: string | number | boolean | null;
  /** When AfterBell received the response (ISO 8601). */
  retrievedAt: string;
  /** The record's own last_updated, if CoinGecko returned one. */
  sourceTimestamp?: string;
  creditCount?: number;
  elapsedMs?: number;
  /** SHA-256 of the canonical JSON of the full response AfterBell received. */
  responseHash: string;
  verificationStatus: VerificationStatus;
  mode: DataMode;
}

/** Metadata about one CoinGecko response, shared by every receipt derived from it. */
export interface ResponseMeta {
  endpoint: string;
  params: Record<string, string>;
  retrievedAt: string;
  sourceTimestamp?: string;
  creditCount?: number;
  elapsedMs?: number;
  notice?: string;
  responseHash: string;
  mode: DataMode;
}

export type AssetType =
  | "stock"
  | "commodity"
  | "currency"
  | "government_security"
  | "etf"
  | "real_estate"
  | "unknown";

export interface RwaIdentity {
  /** CoinGecko RWA ID, e.g. "tesla". */
  rwaId: string;
  name: string;
  symbol: string;
  slug: string | null;
  assetType: AssetType;
  rank: number | null;
  hasTokens: boolean | null;
}

export interface RwaProfile extends RwaIdentity {
  description: string | null;
  logo: string | null;
  website: string | null;
  /** Only fields CoinGecko actually returned (non-null). */
  facts: { label: string; value: string }[];
}

export interface TokenRepresentation {
  /** CoinGecko coin ID of the token, e.g. "tesla-xstock". */
  coinId: string;
  name: string | null;
  symbol: string | null;
  price: number | null;
  marketCap: number | null;
  volume24h: number | null;
  /** Currency of price/marketCap (token prices are USD). */
  currency: string;
  issuer: { id: string; name: string } | null;
  chains: string[];
  /** Onchain deployments from /rwas/{id} tokens[].platforms: CoinGecko platform ID + address. */
  contracts: { platform: string; address: string }[];
  logo: string | null;
  priceReceipt: EvidenceReceipt | null;
}

export interface TradfiMarket {
  venue: string | null;
  ticker: string | null;
  url: string | null;
  price: number | null;
  currency: string | null;
}

export interface AggregateQuote {
  averageTokenizedPrice: number | null;
  tokenizedMarketCap: number | null;
  tokenizedVolume24h: number | null;
  lastUpdated: string | null;
  receipts: {
    averageTokenizedPrice: EvidenceReceipt;
    tokenizedMarketCap: EvidenceReceipt;
    tokenizedVolume24h: EvidenceReceipt;
  };
}

export interface IssuerSummary {
  id: string;
  name: string;
  numTokens: number | null;
  active: boolean | null;
  website: string | null;
}

/** Listed-share price from outside CoinGecko (see lib/api/reference.ts). */
export interface ReferencePrice {
  symbol: string;
  /** Last regular-session price (the close, when the market is shut). */
  regular: number | null;
  regularAt: string | null;
  /** Latest pre/after-hours trade, if one is newer than the regular price. */
  extended: number | null;
  extendedAt: string | null;
  currency: string;
  receipt: EvidenceReceipt;
  /** Receipt for the extended-hours print, when there is one. */
  extendedReceipt: EvidenceReceipt | null;
}

export interface Passport {
  mode: DataMode;
  currency: string;
  profile: RwaProfile;
  identityReceipt: EvidenceReceipt;
  aggregate: AggregateQuote | null;
  tokens: TokenRepresentation[];
  tradfi: TradfiMarket[];
  /** Stocks/ETFs only; null when no outside reference was available. */
  reference: ReferencePrice | null;
  issuers: IssuerSummary[];
  chains: string[];
  /** Non-fatal problems (e.g. issuer index unavailable). Shown quietly in the UI. */
  warnings: string[];
  responses: ResponseMeta[];
}

export interface RwaListRow extends RwaIdentity {
  averageTokenizedPrice: number | null;
  tokenizedMarketCap: number | null;
  tokenizedVolume24h: number | null;
  tokenCount: number | null;
}

export interface DailyPulse {
  generatedAt: string;
  fearGreed: { value: number; classification: string | null; receipt: EvidenceReceipt } | null;
  altcoinSeason: { value: number; receipt: EvidenceReceipt } | null;
  global: {
    totalMarketCap: number | null;
    totalVolume24h: number | null;
    marketCapChange24h: number | null;
    btcDominance: number | null;
    ethDominance: number | null;
    receipts: Record<"totalMarketCap" | "totalVolume24h" | "btcDominance" | "ethDominance", EvidenceReceipt>;
  } | null;
  errors: string[];
}
