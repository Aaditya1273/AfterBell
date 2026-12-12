import { describe, expect, it } from "vitest";
import { gradeCall, patienceSaved, weekKey, weekStreak } from "@/lib/weekly";

describe("weekly rhythm", () => {
  it("counts consecutive weeks, tolerating a Tuesday holiday open", () => {
    expect(weekStreak(["2026-11-16", "2026-11-23", "2026-11-30"], "2026-11-30")).toBe(3);
    expect(weekStreak(["2026-01-12", "2026-01-20"], "2026-01-20")).toBe(2); // MLK Monday → Tuesday open
    expect(weekStreak(["2026-11-09", "2026-11-30"], "2026-11-30")).toBe(1); // gap breaks it
    expect(weekStreak(["2026-11-02"], "2026-11-30")).toBe(0); // lapsed
  });

  it("grades a call against the reopen and Friday's close", () => {
    expect(gradeCall({ symbol: "TSLA", call: 409, lastClose: 400 }, 410)).toEqual({ errBps: 24, closeErrBps: 244, beatClose: true });
  });

  it("patience can save or cost money", () => {
    const w = { rwaId: "tesla", token: "TSLAX", shareSymbol: "TSLA", price: 420, unit: 1, sizeUsd: 1000, reopenAt: "", at: "" };
    expect(patienceSaved(w, 400)).toBeCloseTo(50);
    expect(patienceSaved({ ...w, price: 390 }, 400)).toBeCloseTo(-25);
    expect(weekKey("2026-11-30T14:30:00.000Z")).toBe("2026-11-30");
  });
});
