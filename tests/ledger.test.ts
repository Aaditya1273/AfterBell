import { describe, expect, it } from "vitest";
import { gradeWindows, median, summarize } from "@/lib/ledger";

// Fri 27 Nov 2026 (early close 13:00 ET = 18:00Z) → Mon 30 Nov open 14:30Z.
const sessions = [
  { at: "2026-11-27T14:30:00.000Z", open: 390, close: 400 },
  { at: "2026-11-30T14:30:00.000Z", open: 410, close: 412 },
  { at: "2026-12-01T14:30:00.000Z", open: 408, close: 405 },
];

describe("gradeWindows", () => {
  it("grades weekend token prices against the Monday open, not Friday's close", () => {
    const token = [
      { at: "2026-11-27T12:00:00.000Z", close: 395 }, // before the close: ignored
      { at: "2026-11-28T12:00:00.000Z", close: 405 },
      { at: "2026-11-29T12:00:00.000Z", close: 409 },
      { at: "2026-11-29T18:00:00.000Z", close: 412 },
      { at: "2026-11-30T12:00:00.000Z", close: 370 }, // Mon pre-market: the share trades, so not a closed-market price
      { at: "2026-12-01T03:00:00.000Z", close: 409 }, // Mon overnight (22:00 ET)
    ];
    const { windows, unit } = gradeWindows(token, sessions);
    expect(unit).toBe(1);
    expect(windows).toHaveLength(2);
    const w = windows[0];
    expect(w.kind).toBe("weekend");
    expect(w.closedAt).toBe("2026-11-27T18:00:00.000Z");
    expect(w.samples).toBe(3);
    expect(w.medianPremiumBps).toBe(-24); // 409/410 - 1
    expect(w.lastCloseErrorBps).toBe(-244); // 400/410 - 1
    expect(w.tokenBeatClose).toBe(true);
    expect(windows[1].kind).toBe("overnight");
  });

  it("normalises a token that prices as 10 shares", () => {
    const token = [{ at: "2026-11-28T12:00:00.000Z", close: 4100 }];
    const { windows, unit } = gradeWindows(token, sessions);
    expect(unit).toBe(10);
    expect(windows[0].medianPremiumBps).toBe(0);
  });

  it("summarizes", () => {
    const { windows } = gradeWindows([{ at: "2026-11-28T12:00:00.000Z", close: 420 }], sessions);
    const s = summarize(windows);
    expect(s).toMatchObject({ windows: 1, weekendWindows: 1, medianPremiumBps: 244, beatCloseRate: 0 });
    expect(median([3, 1, 2, 4])).toBe(2.5);
  });
});

describe("barsFromChart (live CoinGecko market_chart shape)", async () => {
  const { barsFromChart } = await import("@/lib/ledger");
  it("keeps [ms, price] points at their own instant and drops junk", () => {
    const prices = [[1797059340000, 351.67], [1797059340000, 0], ["x", 1], null];
    expect(barsFromChart(prices)).toEqual([{ at: new Date(1797059340000).toISOString(), close: 351.67 }]);
    expect(barsFromChart({})).toEqual([]);
  });
});

describe("calibratedBand", async () => {
  const { calibratedBand } = await import("@/lib/ledger");
  it("widens the band to cover 80% of past misses, never below the floor", () => {
    const misses = Array.from({ length: 100 }, (_, i) => i * 5); // 0..495 bps
    const c = calibratedBand(misses, 0.02)!;
    expect(c.band).toBeCloseTo(0.0395, 4); // 80th percentile = 395 bps
    expect(c.covered).toBeCloseTo(0.8, 2);
    expect(calibratedBand(misses.map((m) => m / 10), 0.02)!.band).toBe(0.02); // floor wins
  });
  it("needs enough history", () => {
    expect(calibratedBand([10, 20, 30], 0.02)).toBeNull();
  });
});
