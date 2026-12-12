/** One name, one description, one URL everywhere (pages, metadata, llms.txt, OpenAPI, JSON-LD). */
export const SITE = {
  url: (process.env.SITE_URL || "https://afterbell.zen-web.workers.dev").replace(/\/$/, ""),
  name: "AfterBell",
  product: "AfterBell",
  tagline: "Know if a tokenized stock's price is real before you trade.",
  description:
    "AfterBell is a free pre-trade check for tokenized stocks on Solana. Before you buy or sell a token like TSLAx or NVDAx, it checks the price against the listed share and the US market session, measures how far your order would move the Solana pools you would trade into, shows what the token legally is, and checks every tokenized stock a Solana wallet holds. Built on the CoinGecko API; every number links to the response it came from.",
  repo: "https://github.com/Aaditya1273/AfterBell",
} as const;

/** Inline JSON-LD safely (Next.js docs pattern: escape "<"). */
export const jsonLd = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
