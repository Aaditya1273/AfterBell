import Image from "next/image";
import Link from "next/link";
import coverage from "@/data/coverage.json";
import { cgGet } from "@/lib/api/coingecko";
import type { CgCoinMarket } from "@/lib/api/cg-types";
import { CoinGeckoAttribution } from "@/components/attribution";

const WALL = coverage.assets.slice(0, 48);
const asOf = new Date(coverage.asOf).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmt = (n: number) => n.toLocaleString("en-US");

/** Token logos for the wall in one /coins/markets call, cached a day. The wall still renders (symbols only) without them. */
async function logos(): Promise<Map<string, string>> {
  const ids = [...new Set(WALL.flatMap((a) => a.tokens.slice(0, 8).map((t) => t.id)))].sort().slice(0, 250);
  try {
    const r = await cgGet<CgCoinMarket[]>("/coins/markets", { vs_currency: "usd", ids: ids.join(","), per_page: "250" }, { revalidate: 86_400 });
    return new Map(r.data.flatMap((c) => (c.image ? [[c.id, c.image.replace("/large/", "/small/")] as const] : [])));
  } catch {
    return new Map();
  }
}

/** Every tokenized asset AfterBell can check, from a dated CoinGecko snapshot. Each asset opens its live check. */
export async function Coverage() {
  const img = await logos();
  const t = coverage.totals;
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-24 sm:px-6 lg:px-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:items-end">
        <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Not just Tesla. Every token, every issuer.</h2>
        <dl className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          {[
            [t.assets, "tokenized assets"],
            [t.tokens, "tokens"],
            [t.solanaTokens, "on Solana"],
            [t.issuers, "issuers"],
          ].map(([v, k]) => (
            <div key={k}>
              <dt className="sr-only">{k}</dt>
              <dd className="display text-4xl tabular sm:text-5xl">{fmt(Number(v))}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">{k}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ul className="flex flex-wrap gap-2.5" aria-label="The largest tokenized assets AfterBell checks">
        {WALL.map((a) => {
          const shown = a.tokens.slice(0, 8);
          const onSolana = a.tokens.filter((x) => "solana" in x).length;
          return (
            <li key={a.rwaId}>
              <Link
                href={`/passport/${a.rwaId}#afterbell`}
                title={`${a.name}: ${a.tokens.map((x) => x.symbol).join(", ")}`}
                className="press flex items-center gap-2.5 rounded-full border bg-paper py-1.5 pr-3.5 pl-1.5 transition-colors hover:border-foreground/40"
              >
                <span className="flex" aria-hidden>
                  {shown.map((x, i) =>
                    img.get(x.id) ? (
                      <Image key={x.id} src={img.get(x.id)!} alt="" width={26} height={26} unoptimized loading="lazy" className="size-[26px] rounded-full border-2 border-paper bg-background" style={{ marginLeft: i ? -10 : 0 }} />
                    ) : null
                  )}
                </span>
                <span className="font-mono text-[13px] font-medium">{a.symbol}</span>
                {onSolana > 0 && <span className="rounded-full bg-[#9945FF]/12 px-1.5 font-mono text-[10px] text-[#7B3FE4]">SOL {onSolana}</span>}
                <span className="sr-only">{`${a.name}, ${a.tokens.length} tokens, ${onSolana} on Solana`}</span>
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          The 48 largest of {fmt(t.assets)} tokenized assets by tokenized market cap, snapshot {asOf}. Any of them can be checked:{" "}
          <Link href="/assets" className="font-medium text-action hover:underline">
            browse all
          </Link>
          .
        </p>
        <CoinGeckoAttribution />
      </div>
    </section>
  );
}
