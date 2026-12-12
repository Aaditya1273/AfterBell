import Image from "next/image";
import Link from "next/link";
import coverage from "@/data/coverage.json";

const logo = (id: number) => `https://s2.coinmarketcap.com/static/img/coins/64x64/${id}.png`;
const tokens = coverage.assets.reduce((n, a) => n + a.tokens.length, 0);
const asOf = new Date(coverage.asOf).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Every token AfterBell can check, by asset: real CMC logos from a dated snapshot. Each asset opens its check. */
export function Coverage() {
  return (
    <section className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-24 sm:px-6 lg:px-10">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)] lg:items-end">
        <h2 className="rise-in display text-4xl leading-[1.1] sm:text-5xl">Not just Tesla. Every token, every issuer.</h2>
        <dl className="grid grid-cols-3 gap-6">
          {[
            [tokens, "tokens"],
            [coverage.assets.length, "stocks and metals"],
            [coverage.issuers, "issuers"],
          ].map(([v, k]) => (
            <div key={k}>
              <dt className="sr-only">{k}</dt>
              <dd className="display text-4xl tabular sm:text-5xl">{v}</dd>
              <dd className="mt-1 text-sm text-muted-foreground">{k}</dd>
            </div>
          ))}
        </dl>
      </div>

      <ul className="flex flex-wrap gap-2.5" aria-label="Assets AfterBell checks">
        {coverage.assets.map((a) => (
          <li key={a.rwaId}>
            <Link
              href={`/passport/${a.rwaId}#afterbell`}
              title={`${a.name}: ${a.tokens.map((t) => t.symbol).join(", ")}`}
              className="press group flex items-center gap-2.5 rounded-full border bg-paper py-1.5 pr-3.5 pl-1.5 transition-colors hover:border-foreground/40"
            >
              <span className="flex" aria-hidden>
                {a.tokens.map((t, i) => (
                  <Image
                    key={t.id}
                    src={logo(t.id)}
                    alt=""
                    width={26}
                    height={26}
                    unoptimized
                    loading="lazy"
                    className="size-[26px] rounded-full border-2 border-paper bg-background"
                    style={{ marginLeft: i ? -10 : 0 }}
                  />
                ))}
              </span>
              <span className="font-mono text-[13px] font-medium">{a.symbol}</span>
              <span className="sr-only">{`${a.name}, ${a.tokens.length} tokens`}</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="text-sm text-muted-foreground">
        The highest-ranked real-world assets on CMC with live tokens, snapshot {asOf}. Logos and counts from the CoinMarketCap API. Any RWA on CMC can be checked:{" "}
        <Link href="/assets" className="font-medium text-action hover:underline">
          browse all of them
        </Link>
        .
      </p>
    </section>
  );
}
