/**
 * AfterBell pre-trade check: "I want to buy or sell $X of token T now. Is this
 * price real right now, and can I get out?" Pure and deterministic. It checks
 * the data; it does not tell anyone what to trade.
 */
import { formatEt } from "./format";
import type { MarketSession } from "./session";

export type Side = "buy" | "sell";

export type VerdictCode =
  | "FAIR_NOW"
  | "WAIT_FOR_THE_BELL"
  | "SWITCH_WRAPPER"
  | "CANT_EXIT_AT_SIZE"
  | "NOT_WHAT_THE_NAME_SAYS"
  | "OFF_FAIR_NOW"
  | "NO_PRICE";

export const VERDICT_LABEL: Record<VerdictCode, string> = {
  FAIR_NOW: "Fair now",
  WAIT_FOR_THE_BELL: "Wait for the bell",
  SWITCH_WRAPPER: "Switch wrapper",
  CANT_EXIT_AT_SIZE: "Thin at this size",
  NOT_WHAT_THE_NAME_SAYS: "Not what the name says",
  OFF_FAIR_NOW: "Off fair price now",
  NO_PRICE: "No price to check",
};

export interface TokenQuote {
  coinId: string;
  symbol: string | null;
  issuer: string | null;
  /** USD price from CoinGecko /coins/markets. */
  price: number | null;
  /** USD liquidity of the deepest DEX pool, when known. */
  liquidityUsd?: number | null;
}

export interface CheckInput {
  token: TokenQuote;
  siblings: TokenQuote[];
  /** Listed-share reference (outside CoinGecko): regular-session price and the newer extended-hours print, if any. */
  reference: { regular: number; extended: number | null } | null;
  session: Pick<MarketSession, "open" | "state" | "nextOpen">;
  side: Side;
  sizeUsd: number;
  /** Extra closed-market band from weekend crypto volatility (fraction, e.g. 0.01). */
  volBand?: number;
}

export interface CheckResult {
  code: VerdictCode;
  label: string;
  reason: string;
  /** Token price vs reference, as a fraction (+0.05 = 5% premium). Null when not computable. */
  premium: number | null;
  band: number;
  /** Estimated price impact of the order, as a fraction. Null when depth is unknown. */
  impact: number | null;
  /** Detected whole-unit multiplier (e.g. 10 = one token is ten shares). 1 when none. */
  unit: number;
  switchTo: TokenQuote | null;
  rows: { label: string; value: string }[];
}

// Defaults. While the market is shut, checkTrade replaces CLOSED_BAND with one calibrated from the Reopen Ledger (calibratedBand).
// ponytail: OPEN_BAND and MAX_IMPACT stay fixed; calibrate them too once there is graded history for them.
export const OPEN_BAND = 0.01;
export const CLOSED_BAND = 0.02;
export const MAX_IMPACT = 0.02;
const UNITS = [0.001, 0.01, 0.1, 0.5, 2, 4, 5, 8, 10, 20, 25, 50, 100, 1000];

/**
 * True when an asset's token prices sit on different unit scales (one token =
 * 10 shares next to one = 1 share), so the tokenized average price blends units.
 */
export function mixedUnits(prices: (number | null)[]): boolean {
  const ps = prices.filter((p): p is number => p != null && p > 0).sort((a, b) => a - b);
  if (ps.length < 2) return false;
  const mid = ps[ps.length >> 1];
  return ps.some((p) => detectUnit(p / mid) !== 1 || p / mid < 0.5);
}

/** Constant-product estimate: selling S into a pool with L total USD liquidity moves price ~ S / (L/2 + S). */
export function priceImpact(sizeUsd: number, liquidityUsd: number | null | undefined): number | null {
  if (liquidityUsd == null || !(liquidityUsd > 0) || !(sizeUsd > 0)) return null;
  return sizeUsd / (liquidityUsd / 2 + sizeUsd);
}

/** A ratio near a clean multiple (within 3%) is a unit difference, not a premium. */
export function detectUnit(ratio: number): number {
  if (Math.abs(ratio - 1) < 0.25) return 1;
  return UNITS.find((u) => Math.abs(ratio / u - 1) < 0.03) ?? 1;
}

const pct = (f: number) => `${f >= 0 ? "+" : ""}${(f * 100).toFixed(2)}%`;
const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: v >= 100 ? 2 : 4 })}`;
const STATE: Record<string, string> = { pre: "pre-market", after: "after-hours", overnight: "overnight", weekend: "weekend", holiday: "holiday" };

/** The worse side of fair for this order: buyers hurt by a premium, sellers by a discount. */
const adverse = (premium: number, side: Side) => (side === "buy" ? premium : -premium);

export function preTradeCheck(input: CheckInput): CheckResult {
  const { token, siblings, reference, session, side, sizeUsd } = input;
  const band = session.open ? OPEN_BAND : CLOSED_BAND + (input.volBand ?? 0);
  const rows: CheckResult["rows"] = [];
  const done = (code: VerdictCode, reason: string, extra: Partial<CheckResult> = {}): CheckResult => ({
    code,
    label: VERDICT_LABEL[code],
    reason,
    premium: null,
    band,
    impact: null,
    unit: 1,
    switchTo: null,
    rows,
    ...extra,
  });

  rows.push({ label: "US session", value: session.open ? "Regular session open" : `Closed (${STATE[session.state] ?? session.state}), opens ${formatEt(session.nextOpen)}` });
  if (token.price == null) return done("NO_PRICE", "CoinGecko returned no price for this token, so there is nothing to check.");
  rows.push({ label: "Token price (CoinGecko)", value: usd(token.price) });

  // Live reference: the regular price while open; when closed, the newest print (extended hours if there was one).
  const ref = reference ? (session.open ? reference.regular : (reference.extended ?? reference.regular)) : null;
  if (ref == null || !(ref > 0)) {
    return done("NO_PRICE", "No listed-share reference price is available to check this token against.");
  }
  rows.push({ label: session.open ? "Listed share (live)" : "Listed share (last print)", value: usd(ref) });

  const unit = detectUnit(token.price / ref);
  if (unit !== 1) {
    rows.push({ label: "Implied unit", value: `1 token ≈ ${unit} share${unit === 1 ? "" : "s"}` });
    return done(
      "NOT_WHAT_THE_NAME_SAYS",
      `One token trades like ${unit} shares, not one. A balance × price view of this token is off by ${unit}x.`,
      { unit }
    );
  }

  const premium = token.price / ref - 1;
  rows.push({ label: "Premium vs share", value: `${pct(premium)} (band ±${(band * 100).toFixed(1)}%)` });
  // A 50%+ discount is never a bargain: it is a different unit, instrument or a dead feed.
  if (premium < -0.5) {
    return done("NOT_WHAT_THE_NAME_SAYS", `Priced ${pct(premium)} below the share. It does not track one share at this price.`, { premium });
  }

  const impact = priceImpact(sizeUsd, token.liquidityUsd);
  if (impact != null) rows.push({ label: `Impact at $${sizeUsd.toLocaleString("en-US")}`, value: pct(-impact).replace("-", "") });
  if (impact != null && impact > MAX_IMPACT) {
    return done("CANT_EXIT_AT_SIZE", `A $${sizeUsd.toLocaleString("en-US")} order would move the deepest pools about ${(impact * 100).toFixed(1)}% (constant-product estimate). Split it, or use the issuer's door if it's open to you.`, { premium, impact });
  }

  const outside = adverse(premium, side) > band;
  if (outside && !session.open) {
    return done(
      "WAIT_FOR_THE_BELL",
      `${side === "buy" ? "You'd pay" : "You'd receive"} ${pct(premium)} vs the last share price while the US market is shut. Only the reopen can validate a closed-market price.`,
      { premium, impact }
    );
  }

  // A sibling wrapper inside the band with depth for the order beats this one.
  const better = siblings
    .filter((s) => s.coinId !== token.coinId && s.price != null && detectUnit(s.price / ref) === 1)
    .map((s) => ({ s, p: s.price! / ref - 1, i: priceImpact(sizeUsd, s.liquidityUsd) }))
    .filter(({ p, i }) => adverse(p, side) < adverse(premium, side) - 0.002 && Math.abs(p) <= band && (i == null || i <= MAX_IMPACT))
    .sort((a, b) => adverse(a.p, side) - adverse(b.p, side))[0];
  if (better && (outside || adverse(premium, side) > 0.005)) {
    rows.push({ label: "Better wrapper", value: `${better.s.symbol ?? better.s.coinId} at ${pct(better.p)}` });
    return done("SWITCH_WRAPPER", `${better.s.symbol ?? "Another token"} tracks the same share ${side === "buy" ? "cheaper" : "richer"} (${pct(better.p)}).`, {
      premium,
      impact,
      switchTo: better.s,
    });
  }

  if (outside) return done("OFF_FAIR_NOW", `The US market is open and this token is ${pct(premium)} from the live share price.`, { premium, impact });

  return done(
    "FAIR_NOW",
    session.open
      ? `Within ±${(band * 100).toFixed(1)}% of the live share price${impact != null ? " and the exit is fine at this size" : ""}.`
      : `Within ±${(band * 100).toFixed(1)}% of the last share price. The market is closed, so this is unvalidated until the reopen.`,
    { premium, impact }
  );
}
