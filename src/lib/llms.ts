import { API, MCP_TOOLS } from "./api-catalog";
import { ENDPOINTS_USED } from "./endpoints";
import { SITE } from "./site";
import coverage from "@/data/coverage.json";

const RULES = [
  "AfterBell checks data; it is not investment advice and never places trades or asks a wallet to sign anything.",
  "Token, issuer, pool and wallet data come from the CoinGecko Pro API. Listed-share prices come from outside CoinGecko (Yahoo Finance) and are labelled `external`, never `verified`.",
  "Every number carries a receipt: endpoint, field, CoinGecko timestamp, retrieval time and a SHA-256 of the response. `/api/evidence` returns that exact response (except wallet balances, which are personal and never re-served).",
  "Live checks are fetched per request. The Reopen Ledger and bell gap are rebuilt after each US open (14:45 UTC weekdays); `builtAt` says when.",
  "Missing values are null, never zero. Treat `NO_PRICE` as unknown, not as a price of 0.",
];

const RAW = `${SITE.repo.replace("github.com", "raw.githubusercontent.com")}/main`;

// Dated figures: keep in step with README.md and JUDGE.md (snapshot 12 Dec 2026, 07:29 UTC).
const RESULTS = [
  "Over 90 days, 896 closed-market windows of 14 Solana-deployed tokens (xStocks and Ondo) on seven stocks missed the share's next open by a median 1.17%: 1.71% on weekends, 1.00% overnight. Only hours when the share can't trade are graded.",
  "Tesla, 4 → 7 Dec 2026: the share closed at $410.65 and reopened at $370.81 (−9.7%). TSLAx sat a median 10.07% above that reopen while the market was shut. Nothing on screen warned weekend buyers.",
  "While the market is shut, the fair band comes from the asset's own graded misses: for Tesla ±3.7% on weekends (covered 82% of 28 windows), in place of a guessed fixed band.",
  "A public Solana wallet holding about $10.5M of tokenized stocks could not sell its $1.7M NVDAx position into Solana pools without moving them about 52% (12 Dec 2026). AfterBell says so and points to the issuer's redemption door.",
  "Liquidation Shield: a public Kamino loan of $12.4k against $20.1k of TSLAx (12 Dec 2026) liquidates if the collateral falls 6.9%. Tesla's 4 → 7 Dec closure moved −9.7%, so that weekend would have liquidated it; repaying about $1,000 survives the worst of the last 64 closures with a 1.5× margin.",
  "Pool Guard: 9 of TSLAx's 20 Solana pools pair it with meme coins (about $81k that looks like depth but pays in a meme coin); exit depth counts only the pools that pay USDC or SOL. Squeeze Watch found 42 of 60 meme/stock pools on Solana high-risk (fresh, thin, churned, pumped, look-alike or off-price), with $1.5M of 24h volume through them (12 Dec 2026).",
  "Why it matters: over an August weekend a meme coin cornered about half of tokenized HIMS on Robinhood Chain and printed $132.64 against a $28.84 Friday close (https://thedefiant.io/news/tokens/a-memecoin-called-boner-has-cornered-half-the-tokenized-hims-and-hers-float). The same pool structure exists on Solana today; Squeeze Watch shows it.",
  `Coverage: ${coverage.totals.assets.toLocaleString("en-US")} tokenized assets, ${coverage.totals.tokens.toLocaleString("en-US")} tokens (${coverage.totals.solanaTokens.toLocaleString("en-US")} on Solana) from ${coverage.totals.issuers} issuers on CoinGecko (snapshot ${coverage.asOf}); any of them can be checked by its rwa_id.`,
];

const VERDICTS: [string, string][] = [
  ["NO_PRICE", "No CoinGecko token price or no share reference: unknown, never zero."],
  ["NOT_WHAT_THE_NAME_SAYS", "One token trades like several shares, or more than 50% below one share: a different unit or instrument."],
  ["CANT_EXIT_AT_SIZE", "Shown as \"Thin at this size\": the order would move the deepest pools past the limit (constant-product estimate)."],
  ["WAIT_FOR_THE_BELL", "The market is shut and the price is outside the closed-market band; only the reopen can confirm it."],
  ["SWITCH_WRAPPER", "Another token on the same share is closer to fair and deep enough for the order."],
  ["OFF_FAIR_NOW", "The market is open and the token is outside the band against the live share."],
  ["FAIR_NOW", "None of the above: the price sits inside the fair band for this side and size."],
];

/** llms.txt (llmstxt.org format): what AfterBell is, the evidence for it, how to use it, where everything lives. */
export function llmsTxt(full = false): string {
  const out: string[] = [
    `# ${SITE.product}`,
    "",
    `> ${SITE.description}`,
    "",
    `Live: ${SITE.url} · Source: ${SITE.repo} · Built for "Long Tail: a CoinGecko API Hackathon on Solana", Trading & Financial Markets track.`,
    "",
    "**The problem:** tokenized stocks trade 24/7 on Solana, but the US market behind them is shut about 135.5 of 168 hours a week. In those hours nothing live confirms a token's price, and Solana pools can be too thin to sell a real position. AfterBell answers one question before a trade: is this token's price real right now, and can I get out at my size? Then two weekend risks a price chart doesn't show: a loan against the stock liquidated by the reopen gap (Liquidation Shield, Kamino), and a meme-coin pool printing a fake stock price (Pool Guard and Squeeze Watch).",
    "",
    "Rules for agents:",
    ...RULES.map((r) => `- ${r}`),
    "",
    "## Evaluate it in 60 seconds",
    `1. Open ${SITE.url}: the hero is a live AfterBell check of Tesla's largest token, built from CoinGecko data on that visit. Tap a numbered chip to open its receipt.`,
    `2. Open ${SITE.url}/wallet and press "Try a public wallet" (or connect Phantom): every tokenized stock in a Solana wallet, each checked as a sell of the whole position.`,
    `3. Open ${SITE.url}/passport/tesla#afterbell and change side, size (try $25,000) or token; the verdict, the Solana pools and the evidence rows change.`,
    `4. Open ${SITE.url}/shield and press "Try a public borrower": a real Kamino loan against TSLAx, the closure that would have liquidated it, and what to repay.`,
    `5. Open ${SITE.url}/squeeze: every Solana pool pairing a meme coin with a tokenized stock, flagged live.`,
    `6. \`curl -s "${SITE.url}/api/check?rwa_id=tesla&side=sell&size=25000"\` returns the same verdict as JSON with receipts.`,
    "",
    "## Results (dated)",
    ...RESULTS.map((r) => `- ${r}`),
    "",
    "## How CoinGecko API is used",
    "The CoinGecko data drives every verdict: RWA identity and tokens (with each token's Solana mint and issuer), token prices, Solana DEX pool depth, 90 days of hourly token history for the Reopen Ledger, and Solana wallet balances.",
    "",
    ...ENDPOINTS_USED.map((e) => `- \`${e.path}\` (${e.name}): ${e.use}`),
    "",
    "## How Solana is used",
    "- Exit depth: the 3 deepest Solana pools for the token (Raydium, Orca, Meteora…) from CoinGecko onchain data, against the order size.",
    "- Pool Guard: each Solana pool's other side is classified (cash, tokenized stock, meme coin); meme pairs never count as exit depth, and fresh, thin, churned, pumped, look-alike or off-price pools are flagged.",
    "- Squeeze Watch: CoinGecko's megafilter over every Solana pool quoted in a tokenized stock, each held to CoinGecko's price for that token.",
    "- Liquidation Shield: reads a Solana wallet's loans in Kamino's xStocks markets (Kamino API) and grades the buffer against every closure in the Reopen Ledger.",
    "- Wallet check: connect a Solana wallet (Phantom, Solflare) or paste an address; holdings come from CoinGecko onchain wallet balances on Solana. Read-only, nothing is signed.",
    "- The Reopen Ledger grades Solana-deployed tokens first, and the bell gap charts the largest Solana token.",
    "",
    "## API",
    ...API.map((a) => `- [${a.path}](${SITE.url}${a.example}): ${a.summary}`),
    "",
    "## MCP",
    "Install the stdio server (tools call this site's API; the CoinGecko key stays on the server):",
    "",
    "```bash",
    `git clone ${SITE.repo} && cd AfterBell && npm ci`,
    `claude mcp add afterbell -e AFTERBELL_URL=${SITE.url} -- node mcp/server.mjs`,
    "```",
    "",
    ...MCP_TOOLS.map(([n, d]) => `- \`${n}\`: ${d}`),
    "",
    "## Pages",
    `- [Home](${SITE.url}/): a live AfterBell check, the latest closure hour by hour, and every tokenized asset`,
    `- [Wallet](${SITE.url}/wallet): check every tokenized stock in a Solana wallet`,
    `- [Liquidation Shield](${SITE.url}/shield): would a Kamino loan against tokenized stocks survive the next closure`,
    `- [Squeeze Watch](${SITE.url}/squeeze): meme coins paired against tokenized stocks on Solana`,
    `- [Reopen Ledger](${SITE.url}/ledger): every closed-market price graded against the next open (CSV: ${SITE.url}/api/ledger?format=csv)`,
    `- [Tesla](${SITE.url}/passport/tesla): an asset page with the pre-trade check`,
    `- [All RWAs](${SITE.url}/assets): every tokenized asset CoinGecko tracks`,
    `- [Developer guide](${SITE.url}/developers)`,
    "",
    "## Docs",
    `- [README.md](${RAW}/README.md): setup, how CoinGecko API is used, how Solana is used, what was built from 1 Dec`,
    `- [JUDGE.md](${RAW}/JUDGE.md): the judging criteria mapped to evidence, with honest limits`,
    `- [FEEDBACK.md](${RAW}/FEEDBACK.md): building with the CoinGecko API`,
    `- [AGENTS.md](${RAW}/AGENTS.md): guide for coding agents working in the repo`,
    "",
    "## Honest limits",
    "- The listed-share price is the one input from outside CoinGecko, labelled `external`.",
    "- Price impact is a constant-product estimate across the three deepest pools; on concentrated-liquidity pools it can be off either way, so the verdict says \"Thin at this size\", not \"can't exit\".",
    "- Issuer doors cover five issuers (checked 17 Nov 2026). The Reopen Ledger grades the six largest tokenized stocks plus Tesla.",
    "- The wallet check runs the full check on the six largest positions; the rest are listed with their value.",
    "- Liquidation Shield reads Kamino's two xStocks markets only, uses one blended liquidation threshold per loan, holds non-stock collateral and the debt flat, and assumes the stock collateral moves together. Loan data comes from Kamino's API, outside CoinGecko.",
    "- Squeeze Watch scans 60 pools per refresh (top 24h volume and newest).",
    "- Not investment advice. AfterBell never places trades.",
    "",
    "## Optional",
    `- [OpenAPI 3.1](${SITE.url}/openapi.json)`,
    `- [Full API reference for agents](${SITE.url}/llms-full.txt)`,
  ];
  if (!full) return out.join("\n") + "\n";

  const ref: string[] = [
    "",
    "## Verdicts",
    "",
    "One verdict per token, side and size: the first that applies, in this order.",
    "",
    ...VERDICTS.map(([c, d]) => `- \`${c}\`: ${d}`),
    "",
    "## How a receipt is checked",
    "",
    "1. Each number in a response carries a receipt: `endpoint`, `params` (never the key), `field` (JSON path), `value`, `sourceTimestamp`, `retrievedAt`, `responseHash`, `verificationStatus`.",
    "2. `GET /api/evidence?endpoint=…&params=…&hash=…` returns the stored CoinGecko response for that hash.",
    "3. Canonical JSON = object keys sorted recursively, no whitespace; the SHA-256 of it must equal `responseHash` (`matches: true`).",
    "",
    "## API reference",
    "",
  ];
  for (const a of API) {
    ref.push(`### GET ${a.path}`, "", a.description, "");
    if (a.params.length) {
      ref.push("| Param | Required | Description |", "|---|---|---|");
      for (const p of a.params) ref.push(`| \`${p.name}\` | ${p.required ? "yes" : "no"} | ${p.description}${p.enum ? ` One of: ${p.enum.join(", ")}.` : ""} |`);
      ref.push("");
    }
    ref.push("```bash", `curl -s "${SITE.url}${a.example}"`, "```", "");
  }
  ref.push(
    "### Errors",
    "",
    'Errors are JSON: `{"error":{"kind","title","detail"}}` with kinds bad_request (400), not_found (404), rate_limited (429), forbidden (502: endpoint not on the CoinGecko plan), timeout (504), unavailable (502).',
    ""
  );
  return out.join("\n") + "\n" + ref.join("\n");
}
