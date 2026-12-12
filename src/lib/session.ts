/**
 * US equity session clock (NYSE/Nasdaq hours, America/New_York).
 * Pure functions: pass `now` in, get the session out. No I/O.
 *
 * The "door" for a tokenized stock is the regular cash session: only then is
 * there a live underlying price to check a token against.
 */

// ponytail: NYSE calendar hardcoded through 2027 (nyse.com/markets/hours-calendars); extend yearly.
const HOLIDAYS = new Set([
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19",
  "2026-07-03", "2026-09-07", "2026-11-26", "2026-12-25",
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18",
  "2027-07-05", "2027-09-06", "2027-11-25", "2027-12-24",
]);
/** Early-close days: regular session ends 13:00 ET. */
const EARLY_CLOSE = new Set(["2026-11-27", "2026-12-24", "2027-11-26"]);

export type SessionState = "regular" | "pre" | "after" | "overnight" | "weekend" | "holiday";

export interface MarketSession {
  state: SessionState;
  /** True only during the regular cash session. */
  open: boolean;
  label: string;
  /** Next regular-session open (ISO, UTC). */
  nextOpen: string;
  /** Most recent regular-session close at or before now (ISO, UTC). */
  lastClose: string;
}

const LABEL: Record<SessionState, string> = {
  regular: "US market open",
  pre: "Pre-market",
  after: "After-hours",
  overnight: "Overnight",
  weekend: "Weekend: US market closed",
  holiday: "US market holiday",
};

const etFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  weekday: "short",
});

function etParts(d: Date) {
  const p = Object.fromEntries(etFmt.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday as string, minutes: Number(p.hour) * 60 + Number(p.minute) };
}

/** UTC instant of an ET wall-clock time on a YYYY-MM-DD day (handles DST). */
export function etToUtc(day: string, minutes: number): Date {
  const [y, m, d] = day.split("-").map(Number);
  let t = Date.UTC(y, m - 1, d, 0, minutes) + 5 * 3_600_000; // EST guess
  const drift = etParts(new Date(t)).minutes - minutes;
  if (drift !== 0) t -= ((drift + 1440) % 1440 > 720 ? drift - 1440 : drift) * 60_000;
  return new Date(t);
}

const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const isWeekend = (day: string) => [0, 6].includes(new Date(`${day}T12:00:00Z`).getUTCDay());
export const isTradingDay = (day: string) => !isWeekend(day) && !HOLIDAYS.has(day);

const OPEN = 9 * 60 + 30;
const closeOf = (day: string) => (EARLY_CLOSE.has(day) ? 13 * 60 : 16 * 60);

/** Regular-session close instant for a trading day (16:00 ET, 13:00 on early-close days). */
export const sessionCloseUtc = (day: string) => etToUtc(day, closeOf(day));
/** ET calendar day of an instant. */
export const etDay = (d: Date) => etParts(d).day;

export function marketSession(now: Date = new Date()): MarketSession {
  const { day, minutes } = etParts(now);
  let state: SessionState;
  if (isWeekend(day)) state = "weekend";
  else if (HOLIDAYS.has(day)) state = "holiday";
  else if (minutes >= OPEN && minutes < closeOf(day)) state = "regular";
  else if (minutes >= 4 * 60 && minutes < OPEN) state = "pre";
  else if (minutes >= closeOf(day) && minutes < 20 * 60) state = "after";
  else state = "overnight";

  let next = day;
  while (!isTradingDay(next) || (next === day && minutes >= OPEN)) next = addDays(next, 1);
  let last = day;
  while (!isTradingDay(last) || (last === day && minutes < closeOf(day))) last = addDays(last, -1);

  return {
    state,
    open: state === "regular",
    label: LABEL[state],
    nextOpen: etToUtc(next, OPEN).toISOString(),
    lastClose: etToUtc(last, closeOf(last)).toISOString(),
  };
}

/** "1d 4h", "3h 12m", "8m": short countdown to an ISO instant. */
export function countdown(toIso: string, now: Date = new Date()): string {
  const mins = Math.max(0, Math.round((Date.parse(toIso) - now.getTime()) / 60_000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Asset types whose underlying trades on the US cash session. */
export const SESSION_BOUND = new Set(["stock", "etf"]);
