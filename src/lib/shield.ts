/**
 * Liquidation Shield: would a loan backed by tokenized stocks survive the market's next closure?
 * Lending markets on Solana run 24/7; the shares don't. Over a weekend the collateral can gap down at
 * the reopen (or dip on the token's own price) with no chance to top up in between. This grades a loan's
 * buffer against every closure the Reopen Ledger has seen. Pure: inputs are values, not API calls.
 */

export interface ShieldPosition {
  rwaId: string;
  symbol: string;
  valueUsd: number;
  /** Current token price, for a liquidation price per position. */
  price: number | null;
}

export interface Closure {
  reopenAt: string;
  kind: "weekend" | "overnight";
  /** Worst move across the closure, as a fraction (− = down). */
  move: number;
}

export interface ShieldInput {
  stock: ShieldPosition[];
  /** Collateral that isn't a tokenized stock (USDC, cbBTC…), held flat. */
  otherCollateralUsd: number;
  debtUsd: number;
  /** Debt the collateral supports before liquidation (Σ value × liquidation threshold). */
  liqLimitUsd: number;
}

export type ShieldStatus = "liquidatable" | "gap_risk" | "thin_buffer" | "covered" | "no_history";

export interface ShieldResult {
  status: ShieldStatus;
  /** How far the stock collateral can fall, together, before liquidation (fraction; ≤ 0 = liquidatable now). */
  buffer: number;
  /** Price per position at which the loan liquidates, assuming the stock collateral moves together. */
  liquidationPrices: { rwaId: string; symbol: string; price: number | null; at: number | null }[];
  closures: number;
  /** The collateral's move across every graded closure, oldest first. */
  series: Closure[];
  /** Past closures whose move would have liquidated this loan, worst first. */
  hits: Closure[];
  worst: Closure | null;
  /** Repay this much (USD) to survive the worst graded closure with a 1.5× margin (0 when already there). */
  repayUsd: number;
  /** The buffer that repayment buys: 1.5 × the worst graded move, at least 5%. */
  target: number;
}

export const MARGIN = 1.5;
export const MIN_TARGET = 0.05;

/** Value-weighted move of the stock collateral for each closure; positions missing a closure are left out of it. */
export function portfolioClosures(stock: ShieldPosition[], history: Map<string, Closure[]>): Closure[] {
  const byReopen = new Map<string, { kind: Closure["kind"]; sum: number; w: number }>();
  for (const p of stock) {
    for (const c of history.get(p.rwaId) ?? []) {
      const e = byReopen.get(c.reopenAt) ?? { kind: c.kind, sum: 0, w: 0 };
      e.sum += c.move * p.valueUsd;
      e.w += p.valueUsd;
      byReopen.set(c.reopenAt, e);
    }
  }
  return [...byReopen].flatMap(([reopenAt, e]) => (e.w > 0 ? [{ reopenAt, kind: e.kind, move: e.sum / e.w }] : [])).sort((a, b) => a.reopenAt.localeCompare(b.reopenAt));
}

export function shield(input: ShieldInput, history: Map<string, Closure[]>): ShieldResult {
  const S = input.stock.reduce((n, p) => n + p.valueUsd, 0);
  const total = S + input.otherCollateralUsd;
  // ponytail: one blended liquidation threshold (Kamino reports the obligation's total); per-reserve thresholds would split it exactly.
  const lStock = total > 0 ? (input.liqLimitUsd * S) / total : 0;
  const lOther = input.liqLimitUsd - lStock;
  const buffer = lStock > 0 ? 1 - (input.debtUsd - lOther) / lStock : input.debtUsd <= lOther ? 1 : -1;

  const closures = portfolioClosures(input.stock, history);
  const hits = closures.filter((c) => c.move <= -buffer).sort((a, b) => a.move - b.move);
  const worst = closures.reduce<Closure | null>((w, c) => (!w || c.move < w.move ? c : w), null);
  const target = Math.max(MIN_TARGET, worst ? -worst.move * MARGIN : 0);
  const repayUsd = Math.max(0, input.debtUsd - (lOther + lStock * (1 - target)));

  const status: ShieldStatus =
    buffer <= 0 ? "liquidatable" : !closures.length ? "no_history" : hits.length ? "gap_risk" : buffer < target ? "thin_buffer" : "covered";
  return {
    status,
    buffer,
    liquidationPrices: input.stock.map((p) => ({ rwaId: p.rwaId, symbol: p.symbol, price: p.price, at: p.price != null && buffer > 0 ? p.price * (1 - buffer) : null })),
    closures: closures.length,
    series: closures,
    hits,
    worst,
    repayUsd,
    target,
  };
}

export const SHIELD_LABEL: Record<ShieldStatus, string> = {
  liquidatable: "Liquidatable now",
  gap_risk: "A past closure would have liquidated this",
  thin_buffer: "Thin buffer for a closure",
  covered: "Survives every graded closure",
  no_history: "No closure history to grade",
};
