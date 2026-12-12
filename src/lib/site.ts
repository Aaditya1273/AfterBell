/** One name, one description, one URL everywhere (pages, metadata, llms.txt, OpenAPI, JSON-LD). */
export const SITE = {
  url: (process.env.SITE_URL || "https://pulse.zen-web.workers.dev").replace(/\/$/, ""),
  name: "PULSE",
  product: "AfterBell by PULSE",
  tagline: "Know if a tokenized stock's price is real before you trade.",
  description:
    "PULSE is a free pre-trade checker for tokenized stocks. Before you buy or sell a token like TSLAx or AAPLon, AfterBell checks its price against the listed share and the US market session, measures how far your order would move its deepest pool, shows what the token legally is, and grades past closed-market prices against the reopen. Every number links to the CoinMarketCap API response it came from.",
  repo: "https://github.com/notwen123/PULSE",
} as const;

/** Inline JSON-LD safely (Next.js docs pattern: escape "<"). */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
