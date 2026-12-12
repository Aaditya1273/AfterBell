import { API, MCP_TOOLS } from "./api-catalog";
import { ENDPOINTS_USED } from "./endpoints";
import { SITE } from "./site";
import coverage from "@/data/coverage.json";

const RULES = [
  "AfterBell checks data; it is not investment advice and never places trades.",
  "Token data comes from the CoinGecko Pro API. Listed-share prices come from outside CoinGecko and are labelled `external`, never `verified`.",
  "Every number carries a receipt: endpoint, field, CoinGecko timestamp, retrieval time, credits and a SHA-256 of the response. `/api/evidence` returns that exact response.",
  "Live checks are fetched per request. The Reopen Ledger and bell gap are rebuilt after each US open (14:45 UTC weekdays); `builtAt` says when.",
  "Missing values are null, never zero. Treat `NO_PRICE` as unknown, not as a price of 0.",
];

const RAW = `${SITE.repo.replace("github.com", "raw.githubusercontent.com")}/main`;

// Dated figures: keep in step with README.md and JUDGE.md (snapshot 7 Dec 2026, 16:02 UTC).
const RESULTS = [
  "Over 15 weekend and holiday closures, closed-market prices of 14 tokens on seven stock RWAs missed the share's next open by a median 0.91% (190 graded windows). Only hours when the share can't trade are graded.",
  "On 7 Dec 2026, Tesla's TSLAx held near $410 all weekend; Tesla reopened 9.75% lower at $370.61.",
  "While the market is shut, the fair band is calibrated from that asset's own past misses: for Tesla ±3.8% on weekends (covered 82% of 28 graded windows) and ±1.5% overnight (80% of 92).",
  `Coverage: ${coverage.totals.assets} tokenized assets, ${coverage.totals.tokens} tokens (${coverage.totals.solanaTokens} on Solana) from ${coverage.totals.issuers} issuers on CoinGecko (snapshot ${coverage.asOf}); any of them can be checked by its rwa_id.`,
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
    `Live: ${SITE.url} · Video (3 min): https://www.youtube.com/watch?v=PFT8FbPk0Cc · Source: ${SITE.repo} · Built for the CoinGecko "Build with CoinGecko" Round 2, Real World Assets track.`,
    "",
    "**The problem:** tokenized stocks trade 24/7, but the US market behind them is shut about 135.5 of 168 hours a week. In those hours nothing live confirms a token's price, and on-chain pools can be too thin to exit. AfterBell answers one question before a trade: is this token's price real right now, for my side and size?",
    "",
    "Rules for agents:",
    ...RULES.map((r) => `- ${r}`),
    "",
    "## Evaluate it in 60 seconds",
    `1. Open ${SITE.url}: the hero is a live AfterBell check of Tesla's largest token, built from CoinGecko data on that visit. Tap a numbered chip to open its receipt.`,
    `2. Open ${SITE.url}/passport/tesla#afterbell and change side, size (try $25,000) or token; the verdict and its evidence rows change.`,
    `3. \`curl -s "${SITE.url}/api/check?rwa_id=tesla&side=sell&size=25000"\` returns the same verdict as JSON with receipts.`,
    "4. `npm ci && npm run verify` in the repo checks the live site and recomputes receipt hashes with its own code: 18/18 checks pass (7 Dec 2026).",
    "",
    "## Results (dated)",
    ...RESULTS.map((r) => `- ${r}`),
    "",
    "## How it uses CoinGecko",
    "Four CoinGecko endpoint families are joined into one verdict: RWA quotes, crypto metadata (contract addresses and chains), DEX pools and DEX k-line candles. Every value keeps a receipt (endpoint, field, timestamps, credits, SHA-256 of the response).",
    "",
    ...ENDPOINTS_USED.map((e) => `- \`${e.path}\` (${e.name}): ${e.use}`),
    "",
    "## Proof it works",
    `- [/api/health](${SITE.url}/api/health) is 200 only when the scheduled snapshots are fresh (a Cloudflare cron rebuilds them at 14:45 UTC on weekdays).`,
    "- CI runs lint, a type check, 70 unit tests and a production build on every push.",
    "- `npm run verify`: 18 live checks, including a SHA-256 recomputed independently and 12 saved CoinGecko responses whose hashes reproduce.",
    `- [/api/evidence](${SITE.url}/api/evidence?endpoint=/v3/fear-and-greed/latest) serves the exact CoinGecko response behind a receipt; \`matches\` is true when your hash reproduces.`,
    "",
    "## API",
    ...API.map((a) => `- [${a.path}](${SITE.url}${a.example}): ${a.summary}`),
    "",
    "## MCP",
    "Install the stdio server (tools call this site's API; the CoinGecko key stays on the server):",
    "",
    "```bash",
    `git clone ${SITE.repo} && cd AfterBell && npm ci`,
    `claude mcp add pulse -e AFTERBELL_URL=${SITE.url} -- node mcp/server.mjs`,
    "```",
    "",
    ...MCP_TOOLS.map(([n, d]) => `- \`${n}\`: ${d}`),
    "",
    "## Pages",
    `- [Home](${SITE.url}/): a live AfterBell check, the latest closure hour by hour, and every supported token`,
    `- [Reopen Ledger](${SITE.url}/ledger): every closed-market price graded against the next open`,
    `- [Tesla Passport](${SITE.url}/passport/tesla): an example asset page with the pre-trade check`,
    `- [All RWAs](${SITE.url}/assets): every real-world asset CoinGecko tracks`,
    `- [Developer guide](${SITE.url}/developers)`,
    "",
    "## Docs",
    `- [JUDGE.md](${RAW}/JUDGE.md): judging criteria mapped to evidence, with honest limits`,
    `- [README.md](${RAW}/README.md): what it does, the CoinGecko endpoints, evidence of real API calls`,
    `- [ENDPOINTS_USED.md](${RAW}/ENDPOINTS_USED.md): every CoinGecko endpoint and where it is used`,
    `- [FEEDBACK.md](${RAW}/FEEDBACK.md): what the CoinGecko API made possible and where it got in the way`,
    `- [built-for-round-2.md](${RAW}/docs/built-for-round-2.md): what is new in Round 2`,
    `- [AGENTS.md](${RAW}/AGENTS.md): guide for coding agents working in the repo`,
    "",
    "## Honest limits",
    "- The listed-share price is the one input from outside CoinGecko, labelled `external`.",
    "- Price impact is a constant-product estimate across the three deepest pools; on concentrated-liquidity pools it can be off either way, so the verdict says \"Thin at this size\", not \"can't exit\".",
    "- `/v2/cryptocurrency/ohlcv/historical` is blocked on the Basic plan; history comes from DEX k-line candles instead.",
    "- Issuer doors cover five issuers (checked 17 Nov 2026). The Reopen Ledger grades the top six stock RWAs plus Tesla.",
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
    "1. Each number in a response carries a receipt: `endpoint`, `params` (never the key), `field` (JSON path), `value`, `sourceTimestamp`, `retrievedAt`, `creditCount`, `responseHash`, `verificationStatus`.",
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
