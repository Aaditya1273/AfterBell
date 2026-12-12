import Image from "next/image";
import Link from "next/link";
import { checkTrade, type PreTradeAnswer } from "@/lib/api/check";
import { getPassport, searchRwa } from "@/lib/api/rwa";
import { formatMoney } from "@/lib/format";
import type { Passport } from "@/lib/types";
import { RwaSearch } from "@/components/rwa/rwa-search";
import { SessionClock } from "@/components/session-clock";
import { VerdictTicket } from "@/components/landing/verdict-ticket";
import { AfterTheBell } from "@/components/landing/after-the-bell";
import { LedgerLine } from "@/components/landing/ledger-line";
import { ReceiptDocument } from "@/components/receipt/truth-receipt";
import { WeekendTax } from "@/components/pulse/weekend-tax";
import { Coverage } from "@/components/landing/coverage";
import coverage from "@/data/coverage.json";

// Live data on every visit: building it on a machine without CoinGecko access would bake in an empty page.
export const dynamic = "force-dynamic";

/** The asset the landing follows end to end. Real CoinGecko data, never a mockup. */
async function loadFeatured(): Promise<{ p: Passport; check: PreTradeAnswer | null } | null> {
  try {
    const { results } = await searchRwa("TSLA");
    const hit = results.find((r) => r.symbol === "TSLA") ?? results[0];
    if (!hit) return null;
    const [p, check] = await Promise.all([getPassport(hit.rwaId), checkTrade({ rwaId: hit.rwaId, side: "buy", sizeUsd: 1000 }).catch(() => null)]);
    return { p, check };
  } catch {
    return null;
  }
}

const FAQ = [
  [
    "What is AfterBell?",
    "AfterBell is a free pre-trade check for tokenized stocks on Solana. Before you buy or sell a token such as TSLAx or NVDAx, it compares the token's price with the listed share and the US market session, estimates how far your order would move the Solana pools you would trade into, and shows what the token legally is. Connect a wallet and it checks every tokenized stock you hold, and whether a Kamino loan against them would survive the next market closure. Every number links to the CoinGecko API response it came from.",
  ],
  [
    "Is a tokenized stock's weekend price real?",
    "Not until the US market reopens. Tokenized stocks trade around the clock but the shares behind them don't, so for about 135 of the 168 hours in a week nothing live can confirm a token's price. The Reopen Ledger grades every closed-market price for the top stock RWAs against where the share actually opened next.",
  ],
  [
    "Where does the data come from?",
    "Token prices, tokens, issuers, Solana DEX pools and wallet balances come from the CoinGecko Pro API. The listed share's price comes from outside CoinGecko and is labelled that way. Issuer terms come from each issuer's own documents, with the date they were checked.",
  ],
  [
    "Can an AI agent use it?",
    "Yes. There is a JSON API with an OpenAPI 3.1 description, an llms.txt guide, and an MCP server with seven tools: pre-trade check, Solana wallet check, Liquidation Shield, Squeeze Watch, market session, issuer door and reopen grade. The API key stays on AfterBell's server.",
  ],
  ["Is this investment advice?", "No. AfterBell checks data and says where it came from. It never recommends a trade and never places one."],
] as const;

const CHECKS = [
  ["The session", "Is the US market open? When it isn't, nothing live can confirm a token's price, so the check widens its band and says so."],
  ["The share", "The listed share's live price, or its last after-hours print. A token is measured against it, not against other tokens."],
  ["The exit", "The deepest Solana pools that pay cash for that exact token, and how far your order would move them. Pool Guard leaves out pools that pay in a meme coin and flags fresh, thin or off-price ones."],
  ["The door", "What you legally hold, how the issuer lets holders in and out, the minimum, and whether it's open where you live. From the issuer's own documents."],
] as const;

export default async function Landing() {
  const featured = await loadFeatured();
  const check = featured?.check ?? null;
  const priceReceipt = featured?.p.aggregate?.receipts.averageTokenizedPrice;

  return (
    <>
      {/* Hero: the answer, live */}
      <section className="mx-auto grid max-w-7xl items-center gap-14 px-4 pt-14 pb-24 sm:px-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-20 lg:px-10 lg:pt-20">
        <div className="flex min-w-0 flex-col gap-7">
          <SessionClock className="self-start rounded-full border bg-paper px-3 py-1" />
          <h1 className="display text-[2.75rem] leading-[1.04] sm:text-6xl lg:text-[4.25rem]">Know if a tokenized stock&apos;s price is real before you trade.</h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted-foreground">
            Tokenized stocks trade around the clock on Solana. The shares behind them don&apos;t. AfterBell checks a token against its share, the market session, the
            Solana pools you would trade into and its issuer&apos;s terms, and shows you the receipt for every number.
          </p>
          <RwaSearch />
          <LedgerLine />
          <p className="text-sm text-muted-foreground">
            <Link href="/wallet" className="font-medium text-action hover:underline">
              Check your Solana wallet
            </Link>{" "}
            · Building an agent?{" "}
            <Link href="/developers" className="font-medium text-action hover:underline">
              Use the API and MCP server
            </Link>
          </p>
        </div>
        <div className="min-w-0">
          {check ? (
            <VerdictTicket a={check} />
          ) : (
            <p className="rounded-[var(--radius-panel)] border bg-paper p-6 text-sm text-muted-foreground">The live check couldn&apos;t load from CoinGecko right now. Search for any token on the left.</p>
          )}
        </div>
      </section>

      {/* After the bell */}
      <section className="night night-curve isolate overflow-clip">
        <div className="parallax-band relative h-[68vh] min-h-[460px]">
          <Image src="/photos/nyse-night.jpg" alt="The New York Stock Exchange at night, its columns lit, the street empty" fill priority={false} sizes="100vw" className="parallax-photo object-cover object-[50%_35%]" />
          <div className="absolute inset-0 bg-gradient-to-b from-night/30 via-night/55 to-night" aria-hidden />
          <div className="absolute inset-x-0 bottom-0 mx-auto max-w-7xl px-4 pb-14 sm:px-6 lg:px-10">
            <h2 className="rise-in display max-w-3xl text-5xl leading-[1.05] sm:text-6xl lg:text-7xl">The bell stops at 4&nbsp;PM. The tokens don&apos;t.</h2>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-night-muted">
              The US stock market is closed for about 135 of the 168 hours in a week. Here is its most recent closure for Tesla, hour by hour. Scroll to watch it unfold.
            </p>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-10">
          <div className="pb-24">
            <AfterTheBell rwaId={featured?.p.profile.rwaId ?? "tesla"} />
          </div>
        </div>
      </section>

      {/* What gets checked */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-28 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:px-10">
        <div className="flex flex-col gap-4">
          <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Four checks, one answer.</h2>
          <p className="max-w-md text-[17px] leading-relaxed text-muted-foreground">
            Pick a token, buy or sell, and an amount. AfterBell returns one verdict, from &ldquo;Fair now&rdquo; to &ldquo;Thin at this size&rdquo;, with the evidence
            underneath.
          </p>
        </div>
        <dl className="rows">
          {CHECKS.map(([t, d]) => (
            <div key={t} className="grid gap-2 py-6 sm:grid-cols-[10rem_1fr] sm:gap-8">
              <dt className="text-[17px] font-semibold">{t}</dt>
              <dd className="text-[15px] leading-relaxed text-muted-foreground">{d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <Coverage />

      {/* Solana wallet */}
      <section className="night">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:px-10 [&>*]:min-w-0">
          <div className="flex flex-col gap-5">
            <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Could you sell what you hold, right now?</h2>
            <p className="max-w-xl text-[17px] leading-relaxed text-night-muted">
              Connect a Solana wallet, or paste any address. AfterBell reads its balances through the CoinGecko API, finds every tokenized stock, ETF and metal in it, and
              checks the largest positions as a sell of the whole position: the price against the share, the market clock and the Solana pools you would sell into.
              Read-only: nothing is signed.
            </p>
            <Link href="/wallet" className="press self-start rounded-full bg-[#7B3FE4] px-5 py-2.5 text-sm font-medium text-white">
              Check a Solana wallet
            </Link>
          </div>
          <ul className="flex flex-col gap-3 text-[15px] leading-relaxed text-night-muted">
            {[
              ["Every holding matched", `${coverage.totals.solanaTokens.toLocaleString("en-US")} tokenized-stock tokens live on Solana. Each one in the wallet is matched to the stock it tracks.`],
              ["Sized to the position", "A $1.7M position isn't a $1,000 trade. The exit check uses the whole position against the deepest Raydium, Orca and Meteora pools."],
              ["Then check another size", "Each position opens its own check, so you can see the size you could sell without moving the price."],
            ].map(([t, d]) => (
              <li key={t} className="rounded-[var(--radius-panel)] border border-night-line bg-night-raised p-5">
                <p className="font-semibold text-night-text">{t}</p>
                <p className="mt-1">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Shield + Squeeze */}
      <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-24 sm:px-6 lg:px-10">
        <h2 className="rise-in display max-w-3xl text-4xl leading-[1.1] sm:text-5xl">Two weekend risks a price chart doesn&apos;t show.</h2>
        <div className="grid gap-5 lg:grid-cols-2">
          {[
            [
              "/shield",
              "Liquidation Shield",
              "Lending on Solana runs all weekend; the share doesn't trade. AfterBell reads your Kamino xStocks loan, finds where it liquidates, and grades it against every closure of the last 90 days. A public TSLAx loan with a 6.9% buffer would not have survived Tesla's −9.7% reopen on 7 Dec; repaying about $1,000 fixes it.",
              "Would my loan survive?",
            ],
            [
              "/squeeze",
              "Squeeze Watch",
              "Anyone can pair a meme coin with a tokenized stock. In August a meme coin cornered half of tokenized HIMS on Robinhood Chain and printed $132.64 against a $28.84 close. AfterBell scans every such pool on Solana, holds it to CoinGecko's price, and never counts a meme pool as an exit.",
              "See the pools",
            ],
          ].map(([href, t, d, cta]) => (
            <Link key={href} href={href} className="surface press flex flex-col gap-3 p-6 hover:border-foreground/40">
              <p className="eyebrow">{t}</p>
              <p className="text-[16px] leading-relaxed text-muted-foreground">{d}</p>
              <span className="mt-auto text-sm font-medium text-action">{cta} →</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Receipts */}
      {featured?.p.aggregate && priceReceipt && (
        <section className="bg-paper">
          <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-28 sm:px-6 lg:grid-cols-2 lg:px-10 [&>*]:min-w-0">
            <div className="flex flex-col gap-5">
              <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Every number comes with a receipt you can check.</h2>
              <p className="max-w-lg text-[17px] leading-relaxed text-muted-foreground">
                Tap any figure to see the exact CoinGecko call and field it came from, when CoinGecko updated it, when AfterBell fetched it, what it cost, and a SHA-256
                fingerprint of the response. AfterBell serves that exact response too, so you can recompute the hash yourself.
              </p>
              <pre className="overflow-x-auto rounded-[var(--radius-chip)] border bg-background p-4 font-mono text-[12.5px] leading-relaxed">
                {`curl -s "${process.env.SITE_URL ?? "https://afterbell.zen-web.workers.dev"}/api/evidence?endpoint=…&hash=…" \\\n  | jq .matches   # true when the hash is reproduced`}
              </pre>
            </div>
            <div className="overflow-hidden rounded-[var(--radius-panel)] border">
              <ReceiptDocument receipt={priceReceipt} display={formatMoney(featured.p.aggregate.averageTokenizedPrice, featured.p.currency)} animate={false} />
            </div>
          </div>
        </section>
      )}

      {/* Weekly rhythm */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-28 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:px-10">
        <div className="flex flex-col gap-4">
          <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Your week, graded at the reopen.</h2>
          <p className="max-w-md text-[17px] leading-relaxed text-muted-foreground">
            Pulse shows how far last weekend&apos;s token prices sat from the open, lets you call Monday&apos;s open, and counts what waiting saved you. It rewards checking, never trading.
          </p>
          <Link href="/pulse" className="mt-2 self-start press rounded-full bg-action px-5 py-2.5 text-sm font-medium text-action-foreground">
            Open Pulse
          </Link>
        </div>
        <WeekendTax />
      </section>

      {/* Questions people (and assistants) ask */}
      <section className="mx-auto grid max-w-7xl gap-12 px-4 py-24 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:px-10">
        <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Questions, answered plainly.</h2>
        <div className="rows flex flex-col gap-1">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-4 open:pb-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
                {q}
                <span className="text-xl text-muted-foreground transition-transform group-open:rotate-45" aria-hidden>
                  +
                </span>
              </summary>
              <p className="measure mt-3 text-[15px] leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* For agents */}
      <section className="night">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2 lg:px-10 [&>*]:min-w-0">
          <div className="flex flex-col gap-4">
            <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Agents trade at 3 AM. Give them the check.</h2>
            <p className="max-w-lg text-[17px] leading-relaxed text-night-muted">
              The same verdict, evidence and receipts as JSON, and as an MCP server with seven tools: pre-trade check, Solana wallet check, Liquidation Shield, Squeeze Watch, market session, issuer door and reopen grade.
              The CoinGecko key stays on the server.
            </p>
            <Link href="/developers" className="self-start press rounded-full border border-night-line px-5 py-2.5 text-sm font-medium hover:border-night-text">
              Read the developer guide
            </Link>
          </div>
          <pre className="overflow-x-auto rounded-[var(--radius-panel)] border border-night-line bg-night-raised p-5 font-mono whitespace-pre-wrap break-words text-[12.5px] leading-relaxed text-night-text">
            {check
              ? JSON.stringify(
                  { verdict: check.verdict.code, reason: check.verdict.reason, token: check.token.symbol, premium: check.verdict.premium, session: check.session.state, receipts: 3 },
                  null,
                  2
                )
              : `claude mcp add afterbell -- node mcp/server.mjs`}
          </pre>
        </div>
      </section>
    </>
  );
}
