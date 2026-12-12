import { describe, expect, it } from "vitest";
import { cashReference, guardPools, isExit, isTrap, summarizeGuard, type GuardPool } from "@/lib/pool-guard";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const NOW = Date.parse("2026-12-12T12:00:00Z");
const pool = (o: Partial<GuardPool>): GuardPool => ({
  address: o.name ?? "p",
  name: "TSLAx / USDC",
  dex: "Orca",
  stockMint: "TSLAX",
  stockPrice: 350,
  counterMint: USDC,
  counterSymbol: "USDC",
  reserveUsd: 1_000_000,
  volume24hUsd: 100_000,
  priceChange24hPct: 1,
  createdAt: "2025-07-01T00:00:00Z",
  ...o,
});
const known = { isStock: (m: string) => m === "SPCXX", isTicker: (t: string) => t === "TSLA" };

describe("pool guard", () => {
  const pools = [
    pool({ name: "deep" }),
    pool({ name: "deep2", reserveUsd: 300_000, stockPrice: 351 }),
    pool({ name: "MEME / TSLAx", counterMint: "MEME", counterSymbol: "TSLA", reserveUsd: 2_500, volume24hUsd: 90_000, createdAt: "2026-12-11T20:00:00Z", stockPrice: 380 }),
    pool({ name: "SPCXx / TSLAx", counterMint: "SPCXX", counterSymbol: "SPCXx", reserveUsd: 7_000 }),
  ];
  const ref = cashReference(pools);
  const g = guardPools(pools, ref, known, NOW);

  it("prices the stock from the deep cash pools, reserve-weighted", () => {
    expect(ref).toBe(350);
  });

  it("only cash pools are exits", () => {
    expect(g.filter(isExit).map((p) => p.name)).toEqual(["deep", "deep2"]);
    expect(g[3].counter).toBe("stock");
  });

  it("flags a fresh, thin, churned, off-price meme pool with a ticker-like name as a trap", () => {
    const m = g[2];
    expect(m.flags).toEqual(["meme_pair", "lookalike", "fresh", "thin", "off_price", "churn"]);
    expect(isTrap(m)).toBe(true);
    expect(m.deviation).toBeCloseTo(380 / 350 - 1);
  });

  it("summarizes", () => {
    const s = summarizeGuard(g);
    expect(s).toMatchObject({ pools: 4, cashPools: 2, memePools: 1, traps: 1, offPrice: 1, memeReserveUsd: 2_500 });
    expect(s.worst?.name).toBe("MEME / TSLAx");
  });

  it("no cash pools → no reference", () => {
    expect(cashReference([pools[2]])).toBeNull();
  });
});
