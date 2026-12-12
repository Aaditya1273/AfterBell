import { describe, expect, it } from "vitest";
import { isFresh, lastScheduledRun } from "@/lib/freshness";

describe("freshness target", () => {
  it("finds the last weekday 14:45 UTC run", () => {
    expect(lastScheduledRun(new Date("2026-12-07T15:00:00Z")).toISOString()).toBe("2026-12-07T14:45:00.000Z"); // Mon after run
    expect(lastScheduledRun(new Date("2026-12-07T13:00:00Z")).toISOString()).toBe("2026-12-04T14:45:00.000Z"); // Mon before run → Fri
    expect(lastScheduledRun(new Date("2026-12-06T10:00:00Z")).toISOString()).toBe("2026-12-04T14:45:00.000Z"); // Sun → Fri
  });

  it("a Friday build stays fresh all weekend, and goes stale an hour after Monday's run", () => {
    const friday = "2026-12-04T14:46:00Z";
    expect(isFresh(friday, new Date("2026-12-06T23:00:00Z"))).toBe(true);
    expect(isFresh(friday, new Date("2026-12-07T15:30:00Z"))).toBe(true); // grace
    expect(isFresh(friday, new Date("2026-12-07T16:00:00Z"))).toBe(false);
    expect(isFresh("2026-12-07T14:50:00Z", new Date("2026-12-07T16:00:00Z"))).toBe(true);
  });
});
