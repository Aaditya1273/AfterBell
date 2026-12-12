# AGENTS.md

Guide for coding agents and AI reviewers working in this repo.

## What this is

AfterBell: a Next.js 16 app on Cloudflare Workers that checks tokenized-stock prices against the listed share, the US market session, Solana DEX pool depth and the issuer's terms, and checks every tokenized stock in a Solana wallet, grades Kamino loans against market closures (Liquidation Shield) and flags meme-coin pools against tokenized stocks (Pool Guard, Squeeze Watch), using the CoinGecko Pro API. Live: https://afterbell.zen-web.workers.dev.

## Commands

```bash
npm ci
npm test            # vitest, 66 tests, no network
npm run lint        # eslint + tsc --noEmit
npm run verify      # checks the LIVE site and recomputes receipt hashes (needs network, no key)
npm run dev         # local app; needs COIN_GECKO_API_KEY in .env.local for live data
npm run deploy      # Cloudflare deploy (maintainers only)
```

## Where things are

| Path | What |
|---|---|
| `src/lib/api/coingecko.ts` | The only CoinGecko client: timeout, retries, error mapping, response hashing. Server-only. |
| `src/lib/api/normalizers.ts` | Raw CoinGecko shapes (`cg-types.ts`) → internal types (pure). Tests: `tests/normalizers.test.ts`. |
| `src/lib/api/wallet.ts` | Solana wallet check: CoinGecko wallet balances → tokenized holdings → a sell check on the largest. |
| `src/data/coverage.json` | Dated index of tokenized assets, their tokens and Solana mints (`npm run coverage`). |
| `src/lib/pool-guard.ts` | Pool Guard (pure): classify a pool's other side (cash, stock, meme), flag fresh/thin/off-price/churned/pumped/look-alike. Tests: `tests/pool-guard.test.ts`. |
| `src/lib/shield.ts` | Liquidation Shield (pure): a loan's buffer, liquidation prices, closures it wouldn't survive, repayment. Tests: `tests/shield.test.ts`. |
| `src/lib/api/kamino.ts`, `shield.ts`, `squeeze.ts` | Kamino xStocks loans (outside CoinGecko), the Shield composition, Squeeze Watch (megafilter). |
| `src/lib/verdict.ts` | The pre-trade verdict (pure). Tests: `tests/verdict.test.ts`. |
| `src/lib/session.ts` | US market session clock, NYSE calendar (pure). |
| `src/lib/ledger.ts` | Grades closed-market prices against the next open (pure). |
| `src/lib/doors.ts` | Issuer door registry, sourced and dated. |
| `src/lib/receipt.ts` | Canonical JSON + SHA-256 receipts. |
| `src/lib/api/check.ts` | Composes a check from CoinGecko data, Solana pool depth (`dex.ts`) and the reference price. |
| `src/lib/api/ledger.ts`, `bell-gap.ts`, `snapshot.ts` | Precomputed snapshots in Workers KV. |
| `src/lib/api-catalog.ts` | The public API, described once; generates `/llms.txt`, `/llms-full.txt`, `/openapi.json`. |
| `src/app/api/*` | Route handlers (JSON). |
| `worker.ts` | Workers entry: OpenNext handler + weekday cron that rebuilds snapshots. |
| `mcp/server.mjs` | MCP server (stdio) over the public API. |
| `evidence/live/` | Saved live CoinGecko responses with `sha256`, key removed (`npm run evidence`). |

## Rules

- Never commit or log an API key. The key lives in Cloudflare secrets and local `.env` (gitignored).
- Missing values are `null`, never `0`. Don't fabricate a number to fill a gap.
- Anything not from CoinGecko must be labelled as outside CoinGecko (`verificationStatus: "external"`; Kamino loan data is labelled in the UI).
- Show CoinGecko attribution (`src/components/attribution.tsx`) wherever CoinGecko data is shown.
- Keep pure logic in `src/lib/*.ts` with a test; keep I/O in `src/lib/api/`.
- The README, JUDGE.md and llms.txt quote a dated ledger snapshot (12 Dec 2026). If you change a figure, change it everywhere and update the date.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
