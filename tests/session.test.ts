import { describe, expect, it } from "vitest";
import { countdown, etToUtc, marketSession } from "@/lib/session";

describe("marketSession", () => {
  it("weekend points to Monday 9:30 ET and Friday's close", () => {
    const s = marketSession(new Date("2026-11-28T18:00:00Z")); // Sat
    expect(s.state).toBe("weekend");
    expect(s.open).toBe(false);
    expect(s.nextOpen).toBe("2026-11-30T14:30:00.000Z"); // EST
    expect(s.lastClose).toBe("2026-11-27T18:00:00.000Z"); // early close 13:00 ET
  });

  it("knows regular, pre, after and overnight on a summer (EDT) weekday", () => {
    expect(marketSession(new Date("2026-07-15T14:00:00Z")).state).toBe("regular"); // 10:00 EDT
    expect(marketSession(new Date("2026-07-15T12:00:00Z")).state).toBe("pre"); // 08:00
    expect(marketSession(new Date("2026-07-15T21:00:00Z")).state).toBe("after"); // 17:00
    expect(marketSession(new Date("2026-07-16T02:00:00Z")).state).toBe("overnight"); // 22:00
  });

  it("skips holidays when finding the next open", () => {
    const s = marketSession(new Date("2026-11-26T15:00:00Z")); // Thanksgiving
    expect(s.state).toBe("holiday");
    expect(s.nextOpen).toBe("2026-11-27T14:30:00.000Z");
  });

  it("after the close, next open is tomorrow; before it, today's close is not yet last", () => {
    const s = marketSession(new Date("2026-12-01T22:00:00Z")); // Tue 17:00 EST
    expect(s.nextOpen).toBe("2026-12-02T14:30:00.000Z");
    expect(s.lastClose).toBe("2026-12-01T21:00:00.000Z");
    expect(marketSession(new Date("2026-12-01T15:00:00Z")).lastClose).toBe("2026-11-30T21:00:00.000Z");
  });
});

describe("etToUtc / countdown", () => {
  it("handles both DST offsets", () => {
    expect(etToUtc("2026-07-15", 570).toISOString()).toBe("2026-07-15T13:30:00.000Z");
    expect(etToUtc("2026-12-15", 570).toISOString()).toBe("2026-12-15T14:30:00.000Z");
  });
  it("formats", () => {
    const now = new Date("2026-11-28T18:00:00Z");
    expect(countdown("2026-11-30T14:30:00.000Z", now)).toBe("1d 20h");
    expect(countdown("2026-11-28T18:08:00Z", now)).toBe("8m");
  });
});
