/**
 * The weekly rhythm. Rewards checking and forecasting, never trading:
 * no points for trades, no trade button. Pure functions, graded at the reopen.
 */

export interface BellPick {
  symbol: string;
  /** The viewer's forecast for the next session open (USD). */
  call: number;
  /** The share's last regular price when the call was made. */
  lastClose: number;
}

export interface Wait {
  rwaId: string;
  token: string;
  shareSymbol: string;
  /** Token price (USD) when AfterBell said wait, and its share unit. */
  price: number;
  unit: number;
  sizeUsd: number;
  /** The reopen that grades it. */
  reopenAt: string;
  at: string;
}

const bps = (x: number) => Math.round(x * 10_000);

/** Week key = the UTC date of the session open the calls are for. */
export const weekKey = (nextOpenIso: string) => nextOpenIso.slice(0, 10);

/** Consecutive weeks with a call, counting back from the latest key (holiday weeks can open on Tuesday). */
export function weekStreak(keys: string[], current: string): number {
  const days = [...new Set(keys)].sort().reverse().map((k) => Date.parse(`${k}T00:00:00Z`) / 86_400_000);
  const now = Date.parse(`${current}T00:00:00Z`) / 86_400_000;
  if (!days.length || now - days[0] > 9) return 0;
  let n = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = days[i - 1] - days[i];
    if (gap < 5 || gap > 9) break;
    n++;
  }
  return n;
}

export function gradeCall(p: BellPick, open: number) {
  const errBps = Math.abs(bps(p.call / open - 1));
  const closeErrBps = Math.abs(bps(p.lastClose / open - 1));
  return { errBps, closeErrBps, beatClose: errBps < closeErrBps };
}

/**
 * Net dollars a wait saved (+) or cost (−): what the order would have paid
 * over the reopen price. Waiting is not always right, so this can be negative.
 */
export const patienceSaved = (w: Wait, open: number) => w.sizeUsd * (w.price / w.unit / open - 1);
