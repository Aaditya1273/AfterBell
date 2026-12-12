import { describe, expect, it } from "vitest";
import { portfolioClosures, shield, type Closure } from "@/lib/shield";
import { closureMove, type GradedWindow } from "@/lib/ledger";

const c = (reopenAt: string, move: number, kind: Closure["kind"] = "weekend"): Closure => ({ reopenAt, kind, move });
const tsla = { rwaId: "tesla", symbol: "TSLAx", valueUsd: 10_000, price: 400 };

describe("liquidation shield", () => {
  const history = new Map([["tesla", [c("a", -0.02), c("b", -0.097), c("c", 0.01, "overnight")]]]);

  it("buffer: how far stock collateral can fall before the debt hits the liquidation limit", () => {
    // 10k TSLAx at a 75% threshold supports 7.5k; 6k debt → liquidates 20% lower.
    const r = shield({ stock: [tsla], otherCollateralUsd: 0, debtUsd: 6_000, liqLimitUsd: 7_500 }, history);
    expect(r.buffer).toBeCloseTo(0.2);
    expect(r.status).toBe("covered");
    expect(r.liquidationPrices[0].at).toBeCloseTo(320);
    expect(r.worst?.reopenAt).toBe("b");
    expect(r.repayUsd).toBe(0);
  });

  it("flags a loan a past closure would have liquidated, and prices the repayment that survives the worst one", () => {
    const r = shield({ stock: [tsla], otherCollateralUsd: 0, debtUsd: 7_000, liqLimitUsd: 7_500 }, history);
    expect(r.buffer).toBeCloseTo(1 / 15);
    expect(r.status).toBe("gap_risk");
    expect(r.hits.map((h) => h.reopenAt)).toEqual(["b"]);
    // Target buffer 1.5 × 9.7% = 14.55% → debt ≤ 7,500 × 0.8545.
    expect(r.target).toBeCloseTo(0.1455);
    expect(r.repayUsd).toBeCloseTo(7_000 - 7_500 * (1 - 0.1455));
  });

  it("stable collateral is held flat and widens the buffer", () => {
    const r = shield({ stock: [tsla], otherCollateralUsd: 2_000, debtUsd: 7_000, liqLimitUsd: 9_000 }, history);
    // limit splits 7.5k stock / 1.5k other → buffer 1 − (7000 − 1500) / 7500.
    expect(r.buffer).toBeCloseTo(1 - 5_500 / 7_500);
  });

  it("liquidatable now", () => {
    expect(shield({ stock: [tsla], otherCollateralUsd: 0, debtUsd: 8_000, liqLimitUsd: 7_500 }, history).status).toBe("liquidatable");
  });

  it("blends closures by value", () => {
    const h = new Map([
      ["tesla", [c("a", -0.1)]],
      ["nvidia", [c("a", 0.02)]],
    ]);
    const p = portfolioClosures([tsla, { rwaId: "nvidia", symbol: "NVDAx", valueUsd: 30_000, price: 120 }], h);
    expect(p[0].move).toBeCloseTo((-0.1 * 10_000 + 0.02 * 30_000) / 40_000);
  });

  it("closure move takes the worse of the share's reopen gap and the token's closed-market low", () => {
    const w = { lastClose: 410.65, reopen: 370.81, tokenLowBps: -300 } as GradedWindow;
    expect(closureMove(w)).toBeCloseTo(370.81 / 410.65 - 1);
    expect(closureMove({ ...w, reopen: 410, tokenLowBps: -500 })).toBeCloseTo(-0.05);
    expect(closureMove({ ...w, tokenLowBps: undefined })).toBeCloseTo(370.81 / 410.65 - 1);
  });
});
