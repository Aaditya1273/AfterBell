import type { Metadata } from "next";
import { WalletCheckPanel } from "@/components/wallet/wallet-check";

export const metadata: Metadata = {
  title: "Check a Solana wallet's tokenized stocks",
  description: "Connect a Solana wallet or paste an address: AfterBell finds every tokenized stock, ETF and metal it holds and checks whether each could be sold right now.",
  alternates: { canonical: "/wallet" },
};

export default function WalletPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-10">
      <div className="flex flex-col gap-3">
        <p className="eyebrow">Solana wallet check</p>
        <h1 className="display text-4xl leading-[1.08] sm:text-5xl">Could you sell your tokenized stocks right now?</h1>
        <p className="max-w-2xl text-[17px] leading-relaxed text-muted-foreground">
          Connect a wallet or paste a Solana address. AfterBell finds every tokenized stock, ETF and metal it holds, then checks each position against the listed share,
          the US market clock and the Solana pools you would sell into.
        </p>
      </div>
      <WalletCheckPanel />
    </div>
  );
}
