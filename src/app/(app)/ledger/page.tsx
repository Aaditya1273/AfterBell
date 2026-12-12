import type { Metadata } from "next";
import Link from "next/link";
import { getLedgerBasket } from "@/lib/api/ledger";
import { describeCgError } from "@/lib/api/coingecko";
import { formatAgo, formatEt } from "@/lib/format";
import { ErrorState } from "@/components/state/error-state";
import { cn } from "@/lib/utils";
import { SITE, jsonLd } from "@/lib/site";

export const metadata: Metadata = {
  title: "Reopen Ledger: tokenized stock prices graded against the next open",
  description: "How far tokenized stock prices drift while the US market is closed: every weekend and holiday price for the top stock RWAs graded against where the share reopened, by token and by issuer.",
  alternates: { canonical: "/ledger" },
};

/** Signed premium with a glyph, so direction never depends on colour. */
const signed = (bps: number | null) => (bps == null ? "—" : `${bps > 0 ? "▲ +" : bps < 0 ? "▼" : ""}${(bps / 100).toFixed(2)}%`);
const miss = (bps: number | null) => (bps == null ? "—" : `${(Math.abs(bps) / 100).toFixed(2)}%`);
const share = (r: number | null) => (r == null ? "—" : `${Math.round(r * 100)}%`);

export default async function LedgerPage() {
  const result = await getLedgerBasket().catch((e: unknown) => e as Error);
  const closures =
    result instanceof Error || !result.live
      ? 0
      : new Set(result.assets.flatMap((a) => a.tokens.flatMap((t) => t.windows.filter((w) => w.kind === "weekend").map((w) => w.reopenAt)))).size;

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-16 px-4 py-12 sm:px-6 lg:px-10">
      {!(result instanceof Error) && result.live && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@context": "https://schema.org",
            "@type": "Dataset",
            name: "AfterBell Reopen Ledger",
            description:
              "Closed-market (weekend, holiday and overnight) prices of tokenized stocks for the top-ranked stock RWAs, graded against where each listed share opened next: median premium, median miss and share of windows where the token beat the last close, by token and issuer.",
            url: `${SITE.url}/ledger`,
            creator: { "@type": "Organization", name: SITE.name, url: SITE.url },
            license: "https://opensource.org/licenses/MIT",
            isAccessibleForFree: true,
            dateModified: result.builtAt,
            temporalCoverage: "P90D",
            variableMeasured: ["median premium vs next open (bps)", "median absolute miss (bps)", "beat-the-last-close rate"],
            distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE.url}/api/ledger` }],
          })}
        />
      )}
      <header className="flex max-w-3xl flex-col gap-5">
        <h1 className="display text-4xl leading-[1.05] sm:text-6xl">Only the reopen can grade a closed-market price.</h1>
        <p className="text-[17px] leading-relaxed text-muted-foreground">
          While the US market is shut, token venues agreeing with each other proves nothing. The Reopen Ledger takes every token price CoinGecko recorded while the
          market was closed over the last 90 days and grades it against where the share actually opened next.
        </p>
      </header>

      {result instanceof Error ? (
        <ErrorState {...describeCgError(result)} />
      ) : !result.live ? (
        <p className="rounded-[var(--radius-panel)] border bg-paper p-6 text-sm text-muted-foreground">The Reopen Ledger needs live CoinGecko history. Set CMC_API_KEY on the server.</p>
      ) : (
        <>
          <section className="night -mx-4 flex flex-col gap-10 px-4 py-14 sm:-mx-6 sm:rounded-[var(--radius-panel)] sm:px-10 lg:mx-0">
            <p className="display max-w-4xl text-3xl leading-tight sm:text-[2.6rem]">
              Over {closures} weekend and holiday closures, token prices missed the next open by a median {miss(result.headline.weekendAbsErrorBps)}, and beat the
              last close as a forecast {share(result.headline.beatCloseRate)} of the time.
            </p>
            <dl className="grid grid-cols-2 gap-6 pt-4 sm:grid-cols-4">
              {(
                [
                  ["Median miss vs the open", miss(result.headline.weekendAbsErrorBps)],
                  ["Median premium buyers paid", signed(result.headline.weekendPremiumBps)],
                  ["Weekend and holiday windows graded", String(result.headline.weekendWindows)],
                  ["Tokens", String(result.headline.tokens)],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] text-night-muted">{k}</dt>
                  <dd className="mt-1 text-2xl font-semibold tabular">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[13px] text-night-muted">
              Built {formatEt(result.builtAt)} ({formatAgo(result.builtAt)}) on the top-ranked stock RWAs, and rebuilt after every US market open
              {result.fresh ? "" : "; today's update is running now"}. Token history comes from CoinGecko; the next open comes from the listed share, outside CoinGecko.
              Each token&apos;s history call links to its receipt below.
            </p>
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="rise-in display text-2xl sm:text-3xl">How each issuer&apos;s price did against the open</h2>
            <p className="max-w-2xl text-[15px] text-muted-foreground">Median miss against the next open across weekend and holiday closures, for each issuer&apos;s tokens. Lower is better. The issuers cover different stocks and window counts, so differences of a few hundredths of a percent are within noise.</p>
            <ol className="rows rounded-[var(--radius-panel)] border bg-paper p-2">
              {result.byIssuer.map((i, n) => (
                <li key={i.issuer} className="grid grid-cols-[2rem_1fr_auto] items-baseline gap-4 px-5 py-3.5">
                  <span className="text-sm text-muted-foreground tabular">{n + 1}</span>
                  <span className="font-medium">{i.issuer}</span>
                  <span className="text-[15px] tabular">
                    {miss(i.medianAbsErrorBps)} <span className="text-[13px] text-muted-foreground">over {i.windows} windows</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="flex flex-col gap-10">
            <h2 className="rise-in display text-2xl sm:text-3xl">Every token, graded</h2>
            {result.assets.map((a) => (
              <div key={a.rwaId} className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-4">
                  <Link href={`/passport/${a.rwaId}`} className="text-lg font-semibold hover:underline">
                    {a.name} ({a.symbol})
                  </Link>
                  <span className="text-[13px] text-muted-foreground">{a.sessions} share sessions</span>
                </div>
                <div className="relative overflow-x-auto rounded-[var(--radius-panel)] border bg-paper p-2">
                  <table className="rows-table w-full min-w-[680px] border-separate border-spacing-0 text-sm">
                    <thead className="text-left text-[13px] text-muted-foreground">
                      <tr className="">
                        <th scope="col" className="px-4 py-2.5 font-medium">Token</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Windows (weekend + overnight)</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Median premium vs open</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Median miss</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Beat the last close</th>
                        <th scope="col" className="px-4 py-2.5 text-right font-medium">Receipt</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.tokens.map((t) => (
                        <tr key={t.coinId} className="">
                          <th scope="row" className="px-4 py-3 text-left font-normal">
                            <span className="font-medium">{t.symbol ?? t.coinId}</span> <span className="text-muted-foreground">by {t.issuer ?? "unreported issuer"}</span>
                            {t.stats.unit !== 1 && <span className="ml-1 text-brass">(1 token = {t.stats.unit} shares)</span>}
                          </th>
                          <td className="px-4 py-3 text-right">{t.stats.windows}</td>
                          <td className={cn("px-4 py-3 text-right", Math.abs(t.stats.medianPremiumBps ?? 0) > 100 && "font-medium text-down")}>{signed(t.stats.medianPremiumBps)}</td>
                          <td className="px-4 py-3 text-right">{miss(t.stats.medianAbsErrorBps)}</td>
                          <td className="px-4 py-3 text-right">{share(t.stats.beatCloseRate)}</td>
                          <td className="px-4 py-3 text-right">
                            <a
                              className="font-medium text-action hover:underline"
                              href={`/api/evidence?${new URLSearchParams({ endpoint: t.evidence.endpoint, params: new URLSearchParams(t.evidence.params).toString(), hash: t.evidence.responseHash })}`}
                            >
                              View
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground">
            <h2 className="display text-2xl text-foreground sm:text-3xl">Method and data</h2>
            <p className="max-w-3xl">
              For each token: CoinGecko hourly prices for 90 days (<code>/coins/{"{id}"}/market_chart</code>). For each US closure (overnight, weekend, holiday) between one
              session&apos;s close and the next open, every token price while the share couldn&apos;t trade is compared with the share&apos;s next opening print (outside
              CoinGecko). A window&apos;s grade is the median premium; the token &quot;beats the close&quot; when that median sits nearer the reopen than the last close did. The
              token&apos;s lowest closed-market price is kept too: the Liquidation Shield uses the worse of it and the reopen gap. Tokens priced as N shares are normalised.
            </p>
            <p>
              <a href="/api/ledger?format=csv" className="font-medium text-action hover:underline">
                Download every graded window (CSV)
              </a>{" "}
              · <a href="/api/ledger" className="font-medium text-action hover:underline">JSON</a> · rebuilt after each US open.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
