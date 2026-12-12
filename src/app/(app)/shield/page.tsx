import type { Metadata } from "next";
import { ShieldPanel } from "@/components/shield/shield-panel";
import { BY_COIN } from "@/lib/api/coverage-index";

export const metadata: Metadata = {
  title: "Liquidation Shield: would your tokenized-stock loan survive the weekend?",
  description:
    "Lending on Solana runs 24/7; the stock market doesn't. AfterBell reads your Kamino xStocks loans and grades them against every US market closure of the last 90 days: where you liquidate, which reopens would have done it, and what to repay.",
  alternates: { canonical: "/shield" },
};

/** The xStocks Kamino takes as collateral, for the what-if form. */
const COLLATERAL = ["TSLA", "NVDA", "SPY", "QQQ", "GOOGL", "AAPL", "META", "MSTR", "CRCL", "HOOD"];
const TOKENS = COLLATERAL.flatMap((s) => {
  const t = [...BY_COIN.values()].find((x) => x.asset === s && x.issuer === "xStocks" && x.solana);
  return t ? [{ coinId: t.coinId, symbol: `${s}x` }] : [];
});

export default function ShieldPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-10">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">Liquidation Shield · Solana · Kamino</p>
        <h1 className="display text-4xl leading-[1.08] sm:text-5xl">Would your loan survive the weekend?</h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
          Borrow against a tokenized stock on Solana and the loan runs all weekend, but the share doesn&apos;t trade. If it reopens lower, the collateral gaps down with no
          chance to top up. AfterBell finds where your loan liquidates and grades it against every US market closure of the last 90 days.
        </p>
      </div>
      <ShieldPanel tokens={TOKENS} />
    </div>
  );
}
