/**
 * Raw CoinGecko Pro API shapes, as documented and as returned live (12 Dec 2026).
 * Only the fields AfterBell reads; everything optional, because the API omits them freely.
 */

/** /rwas/list item. */
export interface CgRwaListItem {
  id: string;
  symbol: string;
  name: string;
  asset_type?: string | null;
}

export interface CgTokenizedMarketData {
  current_price?: number | null;
  market_cap?: number | null;
  total_volume?: number | null;
  price_change_percentage_24h?: number | null;
  last_updated?: string | null;
}

/** /rwas/markets item. */
export interface CgRwaMarketItem extends CgRwaListItem {
  image?: string | null;
  tokenized_market_data?: CgTokenizedMarketData | null;
}

export interface CgRwaToken {
  id: string;
  symbol?: string | null;
  name?: string | null;
  /** CoinGecko asset platform ID → contract address, e.g. { solana: "Xs…" }. */
  platforms?: Record<string, string | null | undefined> | null;
  issuer_details?: { id?: string | null; name?: string | null } | null;
}

/** /rwas/{id}?tokens=true&tokenized_market_data=true */
export interface CgRwaDetail extends CgRwaListItem {
  image?: { thumb?: string; small?: string; large?: string } | null;
  web_slug?: string | null;
  tokens?: CgRwaToken[] | null;
  tokenized_market_data?: CgTokenizedMarketData | null;
  last_updated?: string | null;
}

/** /coins/markets item (one per token). */
export interface CgCoinMarket {
  id: string;
  symbol?: string | null;
  name?: string | null;
  image?: string | null;
  current_price?: number | null;
  market_cap?: number | null;
  total_volume?: number | null;
  last_updated?: string | null;
}

/** /rwas/issuers/list item. */
export interface CgIssuerListItem {
  id: string;
  name: string;
}

/** /rwas/issuers/{id} */
export interface CgIssuerDetail extends CgIssuerListItem {
  market_cap?: number | null;
  image?: { thumb?: string; small?: string; large?: string } | null;
  tokens?: CgRwaToken[] | null;
  updated_at?: string | null;
}

/** /coins/{id}/market_chart and /rwas/{id}/market_chart: [unix ms, value] pairs. */
export interface CgMarketChart {
  prices?: [number, number][];
  tokenized_prices?: [number, number][];
}

/** /onchain/networks/{network}/tokens/{address}/pools item. */
export interface CgPool {
  id?: string;
  attributes?: {
    name?: string;
    address?: string;
    reserve_in_usd?: string | null;
    volume_usd?: { h24?: string | null } | null;
    pool_created_at?: string | null;
    base_token_price_usd?: string | null;
    quote_token_price_usd?: string | null;
    price_change_percentage?: { h24?: string | null } | null;
  };
  relationships?: {
    dex?: { data?: { id?: string } };
    base_token?: { data?: { id?: string } };
    quote_token?: { data?: { id?: string } };
  };
}

/** Pools responses with `include=base_token,quote_token`: the tokens come back once, under `included`. */
export interface CgPoolsResponse {
  data?: CgPool[];
  included?: { id?: string; type?: string; attributes?: { address?: string; symbol?: string; name?: string; coingecko_coin_id?: string | null } }[];
}

/** /onchain/wallets/{address}/balances */
export interface CgWalletBalances {
  data?: {
    attributes?: {
      wallet_address?: string;
      total_value_usd?: string | null;
      balances?: {
        network?: string;
        address?: string;
        name?: string;
        symbol?: string;
        coingecko_coin_id?: string | null;
        balance?: string | null;
        price_usd?: string | null;
        value_usd?: string | null;
      }[];
    };
  };
}

/** /global */
export interface CgGlobal {
  data?: {
    total_market_cap?: Record<string, number>;
    total_volume?: Record<string, number>;
    market_cap_percentage?: Record<string, number>;
    market_cap_change_percentage_24h_usd?: number;
    updated_at?: number;
  };
}
