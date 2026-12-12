/**
 * Freshness target for precomputed snapshots (the ledger and the bell gap).
 *
 * They change only when a US market closure can be graded, i.e. after a
 * session opens. So they're rebuilt once per weekday at 14:45 UTC (after the
 * 9:30 ET open in both EDT and EST; see the cron in wrangler.jsonc) and are
 * "fresh" when built at or after the most recent scheduled run, plus grace.
 */

export const REFRESH_CRON = "45 14 * * 1-5";
const RUN_MINUTES_UTC = 14 * 60 + 45;
const GRACE_MS = 60 * 60_000;

/** The most recent scheduled run at or before `now` (weekdays, 14:45 UTC). */
export function lastScheduledRun(now: Date = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, RUN_MINUTES_UTC));
  if (d > now) d.setUTCDate(d.getUTCDate() - 1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d.setUTCDate(d.getUTCDate() - 1);
  return d;
}

/** Fresh if built after the last scheduled run (or within the grace period while that run is still going). */
export function isFresh(builtAt: string, now: Date = new Date()): boolean {
  const run = lastScheduledRun(now).getTime();
  const built = Date.parse(builtAt);
  return built >= run || now.getTime() - run < GRACE_MS;
}
