/**
 * Reopen Ledger: grade every closed-market token price against where the
 * share actually reopened. When the cash market is shut, venues agreeing with
 * each other proves nothing; only the reopen validates the price.
 * Pure functions over (token bars, share daily bars).
 */
import { etDay, marketSession, sessionCloseUtc, type SessionState } from "./session";
import { detectUnit } from "./verdict";

export interface Bar {
  at: string;
  close: number;
}
export interface SessionBar {
  /** Session open instant (ISO, UTC). */
  at: string;
  open: number;
  close: number;
}

/**
 * CoinGecko market_chart prices, live shape (12 Dec 2026): [[unixMs, price], …], hourly for 2–90 days.
 * Each point is the price at that instant, so it is used as-is.
 */
export function barsFromChart(prices: unknown): Bar[] {
  if (!Array.isArray(prices)) return [];
  return prices.flatMap((p) => {
    if (!Array.isArray(p)) return [];
    const at = Number(p[0]);
    const close = Number(p[1]);
    return Number.isFinite(close) && close > 0 && Number.isFinite(at) ? [{ at: new Date(at).toISOString(), close }] : [];
  });
}

export interface GradedWindow {
  kind: "weekend" | "overnight";
  closedAt: string;
  reopenAt: string;
  lastClose: number;
  reopen: number;
  samples: number;
  /** Median token premium over the reopen price, in bps (+ = buyers overpaid). */
  medianPremiumBps: number;
  /** How far the last close was from the reopen, in bps. */
  lastCloseErrorBps: number;
  /** True when the median token price sat closer to the reopen than Friday's/yesterday's close did. */
  tokenBeatClose: boolean;
  /** The token's lowest closed-market price vs the last close, in bps (what a 24/7 oracle on the token saw). */
  tokenLowBps?: number;
}

export interface LedgerStats {
  windows: number;
  weekendWindows: number;
  /** Median of window medians, bps over reopen. */
  medianPremiumBps: number | null;
  /** Median absolute miss vs reopen, bps. */
  medianAbsErrorBps: number | null;
  /** Share of windows where the token predicted the reopen better than the last close. */
  beatCloseRate: number | null;
  unit: number;
}

export const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const bps = (x: number) => Math.round(x * 10_000);
/** The share trades in pre-market and after-hours, so a token price there has a live reference; only these hours have none. */
const SHUT = new Set<SessionState>(["overnight", "weekend", "holiday"]);

export function gradeWindows(token: Bar[], sessions: SessionBar[]): { windows: GradedWindow[]; unit: number } {
  if (!token.length || sessions.length < 2) return { windows: [], unit: 1 };
  const ordered = [...sessions].sort((a, b) => a.at.localeCompare(b.at));
  // Tokens priced as N shares (or 1/N): normalise once from the overall ratio.
  const ratio = median(token.map((t) => t.close))! / median(ordered.map((s) => s.close))!;
  const unit = detectUnit(ratio);

  const windows: GradedWindow[] = [];
  for (let i = 0; i + 1 < ordered.length; i++) {
    const prev = ordered[i];
    const next = ordered[i + 1];
    const closedAt = sessionCloseUtc(etDay(new Date(prev.at))).toISOString();
    const reopenAt = next.at;
    const inside = token
      .filter((t) => t.at > closedAt && t.at < reopenAt && SHUT.has(marketSession(new Date(t.at)).state))
      .map((t) => t.close / unit);
    if (!inside.length) continue;
    const prem = inside.map((p) => p / next.open - 1);
    const med = median(prem)!;
    const closeErr = prev.close / next.open - 1;
    windows.push({
      kind: Date.parse(reopenAt) - Date.parse(closedAt) > 30 * 3_600_000 ? "weekend" : "overnight",
      closedAt,
      reopenAt,
      lastClose: prev.close,
      reopen: next.open,
      samples: inside.length,
      medianPremiumBps: bps(med),
      lastCloseErrorBps: bps(closeErr),
      tokenBeatClose: Math.abs(med) < Math.abs(closeErr),
      tokenLowBps: bps(Math.min(...inside) / prev.close - 1),
    });
  }
  return { windows, unit };
}

export function summarize(windows: GradedWindow[], unit = 1): LedgerStats {
  return {
    windows: windows.length,
    weekendWindows: windows.filter((w) => w.kind === "weekend").length,
    medianPremiumBps: median(windows.map((w) => w.medianPremiumBps)),
    medianAbsErrorBps: median(windows.map((w) => Math.abs(w.medianPremiumBps))),
    beatCloseRate: windows.length ? windows.filter((w) => w.tokenBeatClose).length / windows.length : null,
    unit,
  };
}

/**
 * Calibrate the closed-market fair band from graded history: the band that
 * covered `coverage` of past misses against the next open, never below `floor`.
 * Returns the band (fraction) and the share of windows it actually covers.
 */
export function calibratedBand(missesBps: number[], floor: number, coverage = 0.8, minWindows = 20): { band: number; covered: number; windows: number } | null {
  const xs = missesBps.map(Math.abs).filter(Number.isFinite).sort((a, b) => a - b);
  if (xs.length < minWindows) return null;
  const q = xs[Math.min(xs.length - 1, Math.ceil(coverage * xs.length) - 1)] / 10_000;
  const band = Math.max(floor, q);
  return { band, covered: xs.filter((x) => x / 10_000 <= band).length / xs.length, windows: xs.length };
}

/**
 * The worst move a holder's collateral took across one closure, as a fraction (− = down):
 * the lower of the share's reopen vs its last close (an oracle that follows the share jumps there)
 * and the token's lowest closed-market price (an oracle on the token sees that first).
 */
export const closureMove = (w: GradedWindow) => Math.min(w.reopen / w.lastClose - 1, (w.tokenLowBps ?? Infinity) / 10_000);
