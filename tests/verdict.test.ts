import { describe, expect, it } from "vitest";
import { detectUnit, mixedUnits, preTradeCheck, priceImpact, type CheckInput } from "@/lib/verdict";

const open = { open: true, state: "regular" as const, nextOpen: "2026-12-01T14:30:00.000Z" };
const closed = { open: false, state: "weekend" as const, nextOpen: "2026-11-30T14:30:00.000Z" };
const base = (over: Partial<CheckInput> = {}): CheckInput => ({
  token: { coinId: "tesla-xstock", symbol: "TSLAX", issuer: "Backed", price: 401, liquidityUsd: 5_000_000 },
  siblings: [],
  reference: { regular: 400, extended: null },
  session: open,
  side: "buy",
  sizeUsd: 1_000,
  ...over,
});

describe("preTradeCheck", () => {
  it("FAIR_NOW inside the band with the door open", () => {
    expect(preTradeCheck(base()).code).toBe("FAIR_NOW");
  });

  it("WAIT_FOR_THE_BELL for a weekend premium on a buy, but not on a sell", () => {
    const t = { coinId: "tesla-xstock", symbol: "AMC", issuer: "Robinhood", price: 18.04, liquidityUsd: 1e6 };
    // 18.04 vs 2.54 is ~7.1x, not a clean unit, so it is a premium.
    expect(preTradeCheck(base({ token: t, reference: { regular: 2.54, extended: null }, session: closed })).code).toBe("WAIT_FOR_THE_BELL");
    const r = preTradeCheck(base({ token: { ...t, price: 2.8 }, reference: { regular: 2.54, extended: null }, session: closed, side: "sell" }));
    expect(r.code).toBe("FAIR_NOW");
  });

  it("uses the extended-hours print as the closed-market reference", () => {
    const r = preTradeCheck(base({ token: { ...base().token, price: 398 }, reference: { regular: 380, extended: 398.85 }, session: closed }));
    expect(r.code).toBe("FAIR_NOW");
  });

  it("NOT_WHAT_THE_NAME_SAYS when one token prices like 10 shares", () => {
    const r = preTradeCheck(base({ token: { ...base().token, price: 4010 } }));
    expect(r.code).toBe("NOT_WHAT_THE_NAME_SAYS");
    expect(r.unit).toBe(10);
  });

  it("CANT_EXIT_AT_SIZE on a thin pool", () => {
    const r = preTradeCheck(base({ token: { ...base().token, liquidityUsd: 40_000 }, sizeUsd: 5_000 }));
    expect(r.code).toBe("CANT_EXIT_AT_SIZE");
  });

  it("SWITCH_WRAPPER when a sibling is closer to fair and deep enough", () => {
    const r = preTradeCheck(
      base({
        token: { ...base().token, price: 405 },
        siblings: [{ coinId: "tesla-ondo", symbol: "TSLAon", issuer: "Ondo", price: 400.4, liquidityUsd: 3e6 }],
      })
    );
    expect(r.code).toBe("SWITCH_WRAPPER");
    expect(r.switchTo?.symbol).toBe("TSLAon");
  });

  it("OFF_FAIR_NOW when open, outside the band and no better sibling", () => {
    expect(preTradeCheck(base({ token: { ...base().token, price: 420 } })).code).toBe("OFF_FAIR_NOW");
  });

  it("NO_PRICE when CoinGecko has no price or there is no reference", () => {
    expect(preTradeCheck(base({ token: { ...base().token, price: null } })).code).toBe("NO_PRICE");
    expect(preTradeCheck(base({ reference: null })).code).toBe("NO_PRICE");
  });
});

describe("helpers", () => {
  it("priceImpact follows the constant-product estimate", () => {
    expect(priceImpact(1_000, 2_000_000)).toBeCloseTo(0.000999, 5);
    expect(priceImpact(1_000, null)).toBeNull();
  });
  it("mixedUnits flags an average that blends unit scales", () => {
    expect(mixedUnits([135, 1365, 136])).toBe(true); // KLA-style: one wrapper = 10 shares
    expect(mixedUnits([400, 401, 399.5, null])).toBe(false);
  });
  it("detectUnit only snaps to clean multiples", () => {
    expect(detectUnit(1.04)).toBe(1);
    expect(detectUnit(10.1)).toBe(10);
    expect(detectUnit(7.1)).toBe(1);
    expect(detectUnit(1 / 31.1)).toBe(1); // per-gram vs troy ounce is not a listed unit...
  });
  it("...but a deep discount is still flagged, never called fair", () => {
    expect(preTradeCheck(base({ token: { ...base().token, price: 400 / 31.1 } })).code).toBe("NOT_WHAT_THE_NAME_SAYS");
  });
});
