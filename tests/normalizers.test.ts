import { describe, expect, it } from "vitest";
import { contractsOf, normalizeAggregate, normalizeIdentity, normalizeListRow, normalizeTokens, rankSearchResults } from "@/lib/api/normalizers";
import type { ResponseMeta } from "@/lib/types";

const meta = (endpoint: string): ResponseMeta => ({ endpoint, params: {}, retrievedAt: "2026-12-12T07:10:00.000Z", responseHash: "a".repeat(64), mode: "live" });

// Trimmed from the live /rwas/tesla?tokens=true&tokenized_market_data=true response (12 Dec 2026).
const tesla = {
  id: "tesla",
  symbol: "tsla",
  name: "Tesla",
  asset_type: "stock",
  image: { large: "https://coin-images.coingecko.com/x/large/tsla.png" },
  tokens: [
    {
      id: "tesla-xstock",
      symbol: "tslax",
      name: "Tesla xStock",
      platforms: { ethereum: "0x8ad3c73f833d3f9a523ab01476625f269aeb7cf0", solana: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB" },
      issuer_details: { id: "xstocks-ecosystem", name: "xStocks" },
    },
    { id: "tesla-bstocks-tokenized-stock", symbol: "tslab", name: "Tesla (bStocks Tokenized Stock)", platforms: { "binance-smart-chain": "0x5b19" }, issuer_details: { id: "bstocks-ecosystem", name: "BTech Holdings Limited" } },
  ],
  tokenized_market_data: { current_price: 351.69, market_cap: 117149540.77, total_volume: 26396085.92, last_updated: "2026-12-12T07:08:40Z" },
};

describe("normalizeIdentity", () => {
  it("upper-cases tickers and keeps the CoinGecko ID", () => {
    expect(normalizeIdentity({ id: "tesla", symbol: "tsla", name: "Tesla", asset_type: "stock" }, 3, true)).toEqual({
      rwaId: "tesla",
      name: "Tesla",
      symbol: "TSLA",
      slug: "tesla",
      assetType: "stock",
      rank: 3,
      hasTokens: true,
    });
  });
});

describe("normalizeTokens", () => {
  const markets = { data: [{ id: "tesla-xstock", current_price: 351.67, market_cap: 57154087, total_volume: 5083304, image: "https://img/tslax.png", last_updated: "2026-12-12T07:09:53.000Z" }], meta: meta("/coins/markets") };
  const tokens = normalizeTokens(tesla, markets);

  it("prices tokens from /coins/markets and receipts each price", () => {
    expect(tokens[0]).toMatchObject({ coinId: "tesla-xstock", symbol: "TSLAX", price: 351.67, issuer: { id: "xstocks-ecosystem", name: "xStocks" }, logo: "https://img/tslax.png" });
    expect(tokens[0].priceReceipt).toMatchObject({ source: "CoinGecko", endpoint: "/coins/markets", field: "[0].current_price", value: 351.67, sourceTimestamp: "2026-12-12T07:09:53.000Z" });
  });

  it("leaves an unpriced token null, never 0", () => {
    expect(tokens[1]).toMatchObject({ coinId: "tesla-bstocks-tokenized-stock", price: null, marketCap: null, priceReceipt: null });
  });

  it("lists Solana first among a token's deployments", () => {
    expect(tokens[0].chains).toEqual(["solana", "ethereum"]);
    expect(contractsOf({ id: "x", platforms: { ethereum: "0x1", solana: "So1", base: "" } })).toEqual([
      { platform: "solana", address: "So1" },
      { platform: "ethereum", address: "0x1" },
    ]);
  });
});

describe("normalizeAggregate", () => {
  it("receipts each tokenized figure with its field path", () => {
    const a = normalizeAggregate(tesla, meta("/rwas/tesla"))!;
    expect(a.averageTokenizedPrice).toBe(351.69);
    expect(a.receipts.tokenizedMarketCap).toMatchObject({ field: "tokenized_market_data.market_cap", value: 117149540.77, sourceTimestamp: "2026-12-12T07:08:40Z" });
  });
  it("is null when CoinGecko returns no tokenized market", () => {
    expect(normalizeAggregate({ id: "x", symbol: "x", name: "X" }, meta("/rwas/x"))).toBeNull();
  });
});

describe("normalizeListRow", () => {
  it("reads the tokenized market block", () => {
    expect(normalizeListRow({ id: "nvidia", symbol: "nvda", name: "Nvidia", asset_type: "stock", tokenized_market_data: { current_price: 127.95, market_cap: 432682973 } }, 1)).toMatchObject({
      rwaId: "nvidia",
      symbol: "NVDA",
      rank: 1,
      averageTokenizedPrice: 127.95,
      tokenizedMarketCap: 432682973,
      tokenizedVolume24h: null,
    });
  });
});

describe("rankSearchResults", () => {
  const rows = [
    { rwaId: "tesla", name: "Tesla", symbol: "TSLA", slug: "tesla", assetType: "stock" as const, rank: 3, hasTokens: true },
    { rwaId: "tsla-2x", name: "TSLA Leveraged", symbol: "TSLAL", slug: "tsla-2x", assetType: "etf" as const, rank: 40, hasTokens: true },
    { rwaId: "us-treasury-bill", name: "US Treasury Bill", symbol: "TBILL", slug: "us-treasury-bill", assetType: "government_security" as const, rank: 12, hasTokens: true },
  ];
  it("puts the exact symbol first, then prefixes, then names", () => {
    expect(rankSearchResults(rows, "tsla").map((r) => r.rwaId)).toEqual(["tesla", "tsla-2x"]);
    expect(rankSearchResults(rows, "US Treasury")[0].rwaId).toBe("us-treasury-bill");
    expect(rankSearchResults(rows, "tesla")[0].rwaId).toBe("tesla");
  });
});
