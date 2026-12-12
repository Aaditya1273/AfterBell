import Image from "next/image";
import { CG_HREF } from "@/components/attribution";
import Link from "next/link";
import { PulseMark } from "@/components/brand/logo";

export function SiteFooter() {
  return (
    <footer className="mt-32 bg-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-10">
        <div>
          <div className="flex items-center gap-2">
            <PulseMark className="size-5" />
            <span className="display text-2xl">AfterBell</span>
          </div>
          <p className="display mt-3 max-w-xs text-xl text-muted-foreground">Know if the price is real before you trade.</p>
          <p className="mt-6 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Token data from CoinGecko. Listed-share prices come from outside CoinGecko and are labelled that way. Photo of the NYSE at night by{" "}
            <a href="https://www.pexels.com/@keenan-constance-545154/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
              Keenan Constance
            </a>{" "}
            on Pexels.
          </p>
        </div>
        <nav className="grid grid-cols-2 gap-2 text-sm text-muted-foreground" aria-label="Footer">
          <Link href="/passport" className="hover:text-foreground">Assets</Link>
          <Link href="/ledger" className="hover:text-foreground">Reopen Ledger</Link>
          <Link href="/wallet" className="hover:text-foreground">Wallet check</Link>
          <Link href="/shield" className="hover:text-foreground">Liquidation Shield</Link>
          <Link href="/squeeze" className="hover:text-foreground">Squeeze Watch</Link>
          <Link href="/pulse" className="hover:text-foreground">Pulse</Link>
          <Link href="/assets" className="hover:text-foreground">All RWAs</Link>
          <Link href="/saved" className="hover:text-foreground">Saved</Link>
          <Link href="/issuers" className="hover:text-foreground">Issuers</Link>
          <Link href="/developers" className="hover:text-foreground">Evidence API</Link>
        </nav>
        <div className="flex flex-col gap-3 text-xs text-muted-foreground">
          <span className="eyebrow">Data by</span>
          <a href={CG_HREF} target="_blank" rel="noopener" aria-label="CoinGecko">
            <Image src="/pulse/logos/coingecko-wordmark.png" alt="CoinGecko" width={300} height={84} className="h-auto w-36" />
          </a>
          <p>Prices, tokens, issuers, pools and wallet balances from the CoinGecko API. Listed-share prices from Yahoo Finance.</p>
          <p>AfterBell checks data. It isn&apos;t investment advice and never places trades.</p>
        </div>
      </div>
    </footer>
  );
}
