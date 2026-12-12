import "server-only";

/** Kamino Lend's public API (outside CoinGecko): loans backed by tokenized stocks on Solana. */
const KAMINO = "https://api.kamino.finance";
/** Kamino's lending markets that take xStocks as collateral. */
export const XSTOCK_MARKETS = [
  { name: "Kamino xStocks", address: "5wJeMrUYECGq41fxRESKALVcHnNX26TAWy4W98yULsua" },
  { name: "Kamino Sentora xStocks", address: "8BNUWRSibVasaAmhYpBCFpGgMisGKfVAf9ho3Cmf6vjr" },
] as const;
const NONE = "11111111111111111111111111111111";
/** Kamino's scaled fractions: value × 2^60. */
const SF = 2 ** 60;

export interface KaminoLoan {
  market: string;
  marketAddress: string;
  obligation: string;
  deposits: { mint: string; symbol: string; valueUsd: number }[];
  debtUsd: number;
  /** Debt the collateral supports before liquidation (Kamino's borrowLiquidationLimit). */
  liqLimitUsd: number;
  ltv: number | null;
  liquidationLtv: number | null;
}

async function kget<T>(path: string, revalidate: number): Promise<T> {
  const r = await fetch(`${KAMINO}${path}`, { next: { revalidate }, signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`Kamino ${r.status}`);
  return r.json() as Promise<T>;
}

interface Obligation {
  obligationAddress: string;
  state: { deposits: { depositReserve: string; marketValueSf: string }[] };
  refreshedStats: { userTotalDeposit: string; userTotalBorrow: string; borrowLiquidationLimit: string; loanToValue: string; liquidationLtv: string };
}

const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : null);

/** Every open loan a wallet has in Kamino's xStocks markets, with each deposit valued in USD. */
export async function kaminoLoans(owner: string): Promise<KaminoLoan[]> {
  const per = await Promise.all(
    XSTOCK_MARKETS.map(async (m) => {
      const [reserves, obligations] = await Promise.all([
        kget<{ reserve: string; liquidityToken: string; liquidityTokenMint: string }[]>(`/kamino-market/${m.address}/reserves/metrics`, 3600),
        kget<Obligation[]>(`/kamino-market/${m.address}/users/${owner}/obligations`, 60),
      ]);
      const byReserve = new Map(reserves.map((r) => [r.reserve, { mint: r.liquidityTokenMint, symbol: r.liquidityToken }]));
      return obligations.flatMap((o): KaminoLoan[] => {
        const s = o.refreshedStats;
        const debt = n(s?.userTotalBorrow) ?? 0;
        if (debt <= 0) return [];
        const deps = o.state.deposits.filter((d) => d.depositReserve !== NONE).map((d) => ({ reserve: d.depositReserve, sf: Number(d.marketValueSf) / SF }));
        const sum = deps.reduce((a, d) => a + d.sf, 0);
        // Per-deposit values are from Kamino's last onchain refresh; scale them to the refreshed total.
        const total = n(s.userTotalDeposit) ?? sum;
        return [
          {
            market: m.name,
            marketAddress: m.address,
            obligation: o.obligationAddress,
            deposits: deps.flatMap((d) => {
              const r = byReserve.get(d.reserve);
              return r && sum > 0 ? [{ mint: r.mint, symbol: r.symbol, valueUsd: (total * d.sf) / sum }] : [];
            }),
            debtUsd: debt,
            liqLimitUsd: n(s.borrowLiquidationLimit) ?? 0,
            ltv: n(s.loanToValue),
            liquidationLtv: n(s.liquidationLtv),
          },
        ];
      });
    })
  );
  return per.flat();
}
