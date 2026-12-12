import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { getCurrency } from "@/app/actions/currency";
import { CgError, describeCgError } from "@/lib/api/coingecko";
import { ID, getPassport } from "@/lib/api/rwa";
import { explainPassport } from "@/lib/explain";
import { ASSET_TYPE_LABEL, formatCompactMoney, formatEt, formatMoney, parseAbout } from "@/lib/format";
import type { Passport } from "@/lib/types";
import { assetLogo } from "@/lib/asset-logos";
import { SESSION_BOUND, marketSession } from "@/lib/session";
import { DataModeBadge } from "@/components/data-mode-badge";
import { ErrorState } from "@/components/state/error-state";
import { TruthReceipt } from "@/components/receipt/truth-receipt";
import { EvidenceTrail } from "@/components/receipt/evidence-trail";
import { IdentityGraph } from "@/components/rwa/identity-graph";
import { TokenTable } from "@/components/rwa/token-table";
import { SaveButton } from "@/components/rwa/save-button";
import { RecordView } from "@/components/rwa/record-view";
import { ExplainPanel } from "@/components/rwa/explain-panel";
import { AboutAsset } from "@/components/rwa/about-asset";
import { AfterBellPanel } from "@/components/rwa/afterbell-panel";
import { SessionClock } from "@/components/session-clock";
import { cn } from "@/lib/utils";
import { SITE, jsonLd } from "@/lib/site";

type Props = { params: Promise<{ rwaId: string }>; searchParams: Promise<{ token?: string }> };

function parseId(raw: string): string | null {
  return ID.test(raw) ? raw : null;
}

async function load(rwaId: string): Promise<{ passport: Passport } | { error: unknown }> {
  try {
    return { passport: await getPassport(rwaId) };
  } catch (error) {
    return { error };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = parseId((await params).rwaId);
  if (!id) return { title: "RWA Passport" };
  const p = await getPassport(id).catch(() => null);
  const name = p ? `${p.profile.name} (${p.profile.symbol})` : `RWA #${id}`;
  return {
    title: `${name}: tokens, issuers and a pre-trade check`,
    description: p
      ? `${p.tokens.length} tokens track ${p.profile.name} on ${p.chains.length} chains. Check any of them against the ${p.profile.symbol} share, the US session and pool depth before you trade, with CoinGecko receipts.`
      : undefined,
    alternates: { canonical: `/passport/${id}` },
  };
}

function Section({ id, title, lede, children }: { id?: string; title: string; lede?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-6">
      <div className="flex max-w-2xl flex-col gap-2">
        <h2 className="display text-2xl sm:text-[1.75rem]">{title}</h2>
        {lede && <p className="text-[15px] text-muted-foreground">{lede}</p>}
      </div>
      {children}
    </section>
  );
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export default async function PassportPage({ params, searchParams }: Props) {
  const rwaId = parseId((await params).rwaId);
  if (!rwaId) notFound();
  const rawToken = (await searchParams).token;
  const initialToken = rawToken && ID.test(rawToken) ? rawToken : undefined;

  const result = await load(rwaId);
  if ("error" in result) {
    if (result.error instanceof CgError && (result.error.kind === "not_found" || result.error.kind === "bad_request")) notFound();
    const { title, detail } = describeCgError(result.error);
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
        <ErrorState title={title} detail={`${detail} (RWA ID ${rwaId})`} />
      </div>
    );
  }

  const p = result.passport;
  const { profile, aggregate } = p;
  const cur = p.currency;
  const asset = { rwaId: profile.rwaId, symbol: profile.symbol, name: profile.name };
  const logo = assetLogo(profile.symbol, profile.logo);
  const sessionBound = SESSION_BOUND.has(profile.assetType);
  const session = marketSession();
  const ref = p.reference;
  const refPrice = ref ? (session.open ? ref.regular : (ref.extended ?? ref.regular)) : null;
  const refAt = ref ? (session.open ? ref.regularAt : (ref.extendedAt ?? ref.regularAt)) : null;
  const avg = aggregate?.averageTokenizedPrice ?? null;
  // Compare like with like: the aggregate is USD-flat unless a quotes[] currency was picked.
  const avgVsShare = avg != null && refPrice != null && cur === "USD" ? (avg / refPrice - 1) * 100 : null;
  const showCheck = sessionBound && p.tokens.some((t) => t.price != null);

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-20 px-4 py-8 sm:px-6 sm:py-10 lg:px-10">
      <RecordView asset={asset} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Assets", item: `${SITE.url}/passport` },
            { "@type": "ListItem", position: 2, name: profile.name, item: `${SITE.url}/passport/${profile.rwaId}` },
          ],
        })}
      />

      <header className="flex flex-col gap-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <Link href="/passport" className="hover:text-foreground">
            Assets
          </Link>
          <ChevronRight className="size-3" aria-hidden />
          <span className="text-foreground">{profile.symbol}</span>
          <DataModeBadge mode={p.mode} className="ml-2" />
          {sessionBound && <SessionClock className="ml-2" />}
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-center gap-4">
            {logo && (
              <Image src={logo} alt="" width={64} height={64} className="size-14 shrink-0 rounded-[var(--radius-chip)] border bg-paper object-cover sm:size-16" unoptimized={logo.startsWith("http")} />
            )}
            <div className="min-w-0">
              <h1 className="display text-3xl leading-tight break-words sm:text-[2.75rem]">{profile.name}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{profile.symbol}</span>
                <span>{ASSET_TYPE_LABEL[profile.assetType]}</span>
                <TruthReceipt receipt={p.identityReceipt} display={String(profile.rwaId)} hideCue>
                  <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-foreground hover:border-foreground/40">CoinGecko RWA ID {profile.rwaId}</span>
                </TruthReceipt>
                {profile.rank != null && <span>Rank {profile.rank}</span>}
              </div>
            </div>
          </div>
          <SaveButton asset={asset} />
        </div>

        {/* The reference first, then the tokens measured against it. */}
        <div className="grid overflow-hidden rounded-[var(--radius-panel)] border bg-paper md:grid-cols-[1fr_1fr_0.9fr]">
          <div className="flex flex-col gap-2 p-6 md:border-r sm:p-7">
            <p className="text-sm text-muted-foreground">{ref ? `${ref.symbol} share, ${session.open ? "live" : ref.extended != null ? "last extended-hours print" : "last close"}` : "Listed share"}</p>
            {ref && refPrice != null ? (
              <>
                <TruthReceipt receipt={(!session.open && ref.extendedReceipt) || ref.receipt} display={formatMoney(refPrice, ref.currency)}>
                  <span className="text-4xl font-semibold tracking-tight tabular sm:text-5xl">{formatMoney(refPrice, ref.currency)}</span>
                </TruthReceipt>
                <p className="text-xs text-muted-foreground">{formatEt(refAt)}, from the listed market.</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{sessionBound ? "No listed-share reference available right now." : "Not a US-listed share, so there is no session reference."}</p>
            )}
          </div>
          <div className="flex flex-col gap-2 p-6 md:border-r sm:p-7">
            <p className="text-sm text-muted-foreground">Average tokenized price</p>
            {aggregate && avg != null ? (
              <>
                <TruthReceipt receipt={aggregate.receipts.averageTokenizedPrice} display={formatMoney(avg, cur)}>
                  <span className="text-4xl font-semibold tracking-tight tabular sm:text-5xl">{formatMoney(avg, cur)}</span>
                </TruthReceipt>
                <p className="text-xs text-muted-foreground">
                  {avgVsShare != null && (
                    <span className={cn("mr-1 font-medium text-foreground", Math.abs(avgVsShare) > 2 && "text-down")}>
                      {avgVsShare >= 0 ? "▲ +" : "▼ "}
                      {avgVsShare.toFixed(2)}% vs share.
                    </span>
                  )}
                  An average across tokens, not the price of any one.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">CoinGecko returned no tokenized quote for this asset.</p>
            )}
          </div>
          <dl className="grid grid-cols-2 content-center gap-x-6 gap-y-4 p-6 sm:p-7">
            <div>
              <dt className="text-xs text-muted-foreground">Tokenized market cap</dt>
              <dd className="mt-1 text-lg font-semibold tabular">
                {aggregate ? (
                  <TruthReceipt receipt={aggregate.receipts.tokenizedMarketCap} display={formatCompactMoney(aggregate.tokenizedMarketCap, cur)} hideCue>
                    {formatCompactMoney(aggregate.tokenizedMarketCap, cur)}
                  </TruthReceipt>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">24h token volume</dt>
              <dd className="mt-1 text-lg font-semibold tabular">
                {aggregate ? (
                  <TruthReceipt receipt={aggregate.receipts.tokenizedVolume24h} display={formatCompactMoney(aggregate.tokenizedVolume24h, cur)} hideCue>
                    {formatCompactMoney(aggregate.tokenizedVolume24h, cur)}
                  </TruthReceipt>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Tokens</dt>
              <dd className="mt-1 text-lg font-semibold tabular">{p.tokens.length}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Issuers / chains</dt>
              <dd className="mt-1 text-lg font-semibold tabular">
                {p.issuers.length} / {p.chains.length}
              </dd>
            </div>
          </dl>
        </div>

        {p.warnings.length > 0 && (
          <ul className="flex flex-col gap-1.5 rounded-[var(--radius-chip)] border border-warn/40 bg-warn-soft px-4 py-3 text-sm text-warn" role="note">
            {p.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </header>

      {showCheck && (
        <Section id="afterbell" title="Check a trade before you make it" lede="Pick a token, a side and a size. AfterBell checks the price against the share, the US session, pool depth and the issuer's door.">
          <AfterBellPanel
            rwaId={profile.rwaId}
            initialToken={initialToken}
            tokens={p.tokens.map((t) => ({ coinId: t.coinId, symbol: t.symbol, issuer: t.issuer?.name ?? null }))}
          />
        </Section>
      )}

      <Section
        title={`Every token tracking ${profile.name}`}
        lede={`${plural(p.tokens.length, "token")} from ${plural(p.issuers.length, "issuer")} on ${plural(p.chains.length, "chain")}. Each is a separate instrument with its own issuer, legal form and price.${p.tokens.some((t) => t.currency !== cur) ? ` Token prices are in ${p.tokens[0]?.currency}, as CoinGecko returns them.` : ""}`}
      >
        {p.tokens.length ? (
          <TokenTable tokens={p.tokens} refPrice={cur === "USD" || p.tokens[0]?.currency === "USD" ? refPrice : null} rwaId={profile.rwaId} checkable={showCheck} />
        ) : (
          <p className="rounded-[var(--radius-panel)] border bg-paper p-5 text-sm text-muted-foreground">
            {profile.hasTokens === false ? "CoinGecko reports no tokenized representations for this asset." : "No token representations were returned in the latest CoinGecko quote."}
          </p>
        )}
      </Section>

      <Section title="Who stands behind each token" lede="The asset, its CoinGecko identity, each issuer and the chains its tokens live on.">
        <div className="rounded-[var(--radius-panel)] border bg-paper px-4 py-10 sm:px-10">
          <IdentityGraph passport={p} />
        </div>
      </Section>

      {(profile.description || profile.facts.length > 0 || profile.website || p.tradfi.length > 0) && (
        <Section title={`About ${profile.name}`}>
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr]">
            <AboutAsset sections={parseAbout(profile.description)} />
            <dl className="grid content-start grid-cols-[9rem_1fr] gap-y-3 self-start text-sm md:border-l md:pl-8">
              {profile.facts.map((f) => (
                <div key={f.label} className="contents">
                  <dt className="text-muted-foreground">{f.label}</dt>
                  <dd>{f.value}</dd>
                </div>
              ))}
              {profile.website && (
                <>
                  <dt className="text-muted-foreground">Website</dt>
                  <dd>
                    <a href={profile.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                      {profile.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </a>
                  </dd>
                </>
              )}
              {p.tradfi.map((t, i) => (
                <div key={i} className="contents">
                  <dt className="text-muted-foreground">Listed on</dt>
                  <dd>
                    {t.url ? (
                      <a href={t.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                        {t.venue ?? "Venue"} {t.ticker && `(${t.ticker})`}
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </a>
                    ) : (
                      `${t.venue ?? "Venue not reported"} ${t.ticker ? `(${t.ticker})` : ""}`
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </Section>
      )}

      <ExplainPanel lines={explainPassport(p)} />
      <EvidenceTrail responses={p.responses} />
    </div>
  );
}
