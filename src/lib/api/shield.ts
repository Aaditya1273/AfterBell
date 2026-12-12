import "server-only";
import { unstable_cache } from "next/cache";
import { closureMove, gradeWindows } from "@/lib/ledger";
import { marketSession, type MarketSession } from "@/lib/session";
import { shield, type Closure, type ShieldPosition, type ShieldResult } from "@/lib/shield";
import { cgGet } from "./coingecko";
import type { CgCoinMarket } from "./cg-types";
import { BY_COIN, BY_MINT } from "./coverage-index";
import { kaminoLoans } from "./kamino";
import { LEDGER_SNAPSHOT, tokenHistory, type LedgerBasket } from "./ledger";
import { getDailyBars } from "./reference";
import { readSnapshot } from "./snapshot";

export interface ShieldLoan {
  source: "kamino" | "manual";
  market: string | null;
  obligation: string | null;
  stock: ShieldPosition[];
  /** Collateral that isn't a tokenized stock, by symbol, held flat. */
  other: { symbol: string; valueUsd: number }[];
  debtUsd: number;
  liqLimitUsd: number;
  ltv: number | null;
  liquidationLtv: number | null;
  result: ShieldResult;
}

export interface ShieldReport {
  address: string | null;
  session: MarketSession;
  loans: ShieldLoan[];
  /** Assets whose closure history came from the Reopen Ledger snapshot vs graded on demand. */
  history: { rwaId: string; closures: number; from: "ledger" | "graded" }[];
  generatedAt: string;
}

/** One asset's graded closures (90 days): CoinGecko hourly token prices against the share's daily bars. Cached a day. */
const gradedClosures = unstable_cache(
  async (coinId: string, shareSymbol: string): Promise<Closure[]> => {
    const [h, sessions] = await Promise.all([tokenHistory(coinId), getDailyBars(shareSymbol, "6mo", 86_400)]);
    const recent = sessions.filter((b) => Date.parse(b.at) > Date.now() - 95 * 86_400_000);
    return gradeWindows(h.bars, recent).windows.map((w) => ({ reopenAt: w.reopenAt, kind: w.kind, move: closureMove(w) }));
  },
  ["shield-closures-v1"],
  { revalidate: 86_400 }
);

/** ponytail: on-demand grading for at most 4 assets per request (2 upstream calls each; Workers allow 50). */
const MAX_GRADED = 4;

async function historyFor(stock: { rwaId: string; coinId: string; asset: string }[]) {
  const snap = await readSnapshot<LedgerBasket>(LEDGER_SNAPSHOT).catch(() => null);
  const history = new Map<string, Closure[]>();
  const used: ShieldReport["history"] = [];
  for (const a of snap?.data.assets ?? []) {
    if (!stock.some((s) => s.rwaId === a.rwaId)) continue;
    // The asset's first graded token (Solana-first); one series per asset keeps closures from double counting.
    const t = a.tokens[0];
    if (!t) continue;
    history.set(a.rwaId, t.windows.map((w) => ({ reopenAt: w.reopenAt, kind: w.kind, move: closureMove(w) })));
    used.push({ rwaId: a.rwaId, closures: t.windows.length, from: "ledger" });
  }
  const missing = [...new Map(stock.filter((s) => !history.has(s.rwaId)).map((s) => [s.rwaId, s])).values()].slice(0, MAX_GRADED);
  await Promise.all(
    missing.map(async (s) => {
      const cs = await gradedClosures(s.coinId, s.asset).catch(() => []);
      if (!cs.length) return;
      history.set(s.rwaId, cs);
      used.push({ rwaId: s.rwaId, closures: cs.length, from: "graded" });
    })
  );
  return { history, used };
}

async function prices(coinIds: string[]): Promise<Map<string, number | null>> {
  if (!coinIds.length) return new Map();
  const r = await cgGet<CgCoinMarket[]>("/coins/markets", { vs_currency: "usd", ids: [...new Set(coinIds)].join(","), per_page: "250" }, { revalidate: 300 }).catch(() => null);
  return new Map((r?.data ?? []).map((c) => [c.id, c.current_price ?? null] as const));
}

/** Every Kamino xStocks loan a Solana wallet holds, graded against every closure in the Reopen Ledger. */
export async function shieldForWallet(address: string, now?: Date): Promise<ShieldReport> {
  const loans = await kaminoLoans(address);
  const stockOf = (mint: string) => BY_MINT.get(mint);
  const held = loans.flatMap((l) => l.deposits.flatMap((d) => (stockOf(d.mint) ? [stockOf(d.mint)!] : [])));
  const [{ history, used }, px] = await Promise.all([historyFor(held.map((h) => ({ rwaId: h.rwaId, coinId: h.coinId, asset: h.asset }))), prices(held.map((h) => h.coinId))]);

  return {
    address,
    session: marketSession(now),
    loans: loans.map((l) => {
      const stock: ShieldPosition[] = [];
      const other: ShieldLoan["other"] = [];
      for (const d of l.deposits) {
        const s = stockOf(d.mint);
        if (s) stock.push({ rwaId: s.rwaId, symbol: d.symbol, valueUsd: d.valueUsd, price: px.get(s.coinId) ?? null });
        else other.push({ symbol: d.symbol, valueUsd: d.valueUsd });
      }
      const otherUsd = other.reduce((n, o) => n + o.valueUsd, 0);
      return {
        source: "kamino" as const,
        market: l.market,
        obligation: l.obligation,
        stock,
        other,
        debtUsd: l.debtUsd,
        liqLimitUsd: l.liqLimitUsd,
        ltv: l.ltv,
        liquidationLtv: l.liquidationLtv,
        result: shield({ stock, otherCollateralUsd: otherUsd, debtUsd: l.debtUsd, liqLimitUsd: l.liqLimitUsd }, history),
      };
    }),
    history: used,
    generatedAt: new Date().toISOString(),
  };
}

/** A what-if loan: collateral in one tokenized stock, a USD debt and a liquidation LTV. */
export async function shieldManual(opts: { coinId: string; collateralUsd: number; debtUsd: number; liquidationLtv: number; now?: Date }): Promise<ShieldReport> {
  const t = BY_COIN.get(opts.coinId);
  if (!t) throw new Error("coin_id is not an indexed tokenized stock");
  const [{ history, used }, px] = await Promise.all([historyFor([{ rwaId: t.rwaId, coinId: t.coinId, asset: t.asset }]), prices([t.coinId])]);
  const stock = [{ rwaId: t.rwaId, symbol: t.symbol, valueUsd: opts.collateralUsd, price: px.get(t.coinId) ?? null }];
  const liqLimitUsd = opts.collateralUsd * opts.liquidationLtv;
  return {
    address: null,
    session: marketSession(opts.now),
    loans: [
      {
        source: "manual",
        market: null,
        obligation: null,
        stock,
        other: [],
        debtUsd: opts.debtUsd,
        liqLimitUsd,
        ltv: opts.collateralUsd > 0 ? opts.debtUsd / opts.collateralUsd : null,
        liquidationLtv: opts.liquidationLtv,
        result: shield({ stock, otherCollateralUsd: 0, debtUsd: opts.debtUsd, liqLimitUsd }, history),
      },
    ],
    history: used,
    generatedAt: new Date().toISOString(),
  };
}
