# AGENTS.md

Guide for coding agents and AI reviewers working in this repo.

## What this is

AfterBell by PULSE: a Next.js 16 app on Cloudflare Workers that checks tokenized-stock prices against the listed share, the US market session, DEX pool depth and the issuer's terms, using the CoinMarketCap Pro API. Live: https://pulse.zen-web.workers.dev.

## Commands

```bash
npm ci
npm test            # vitest, 70 tests, no network
npm run lint        # eslint + tsc --noEmit
npm run verify      # checks the LIVE site and recomputes receipt hashes (needs network, no key)
npm run dev         # local app; needs CMC_API_KEY in .env for live data
npm run deploy      # Cloudflare deploy (maintainers only)
```

## Where things are

| Path | What |
|---|---|
| `src/lib/api/cmc.ts` | The only CoinMarketCap client: timeout, retries, error mapping, response hashing. Server-only. |
| `src/lib/verdict.ts` | The pre-trade verdict (pure). Tests: `tests/verdict.test.ts`. |
| `src/lib/session.ts` | US market session clock, NYSE calendar (pure). |
| `src/lib/ledger.ts` | Grades closed-market prices against the next open (pure). |
| `src/lib/doors.ts` | Issuer door registry, sourced and dated. |
| `src/lib/receipt.ts` | Canonical JSON + SHA-256 receipts. |
| `src/lib/api/check.ts` | Composes a check from CMC data, DEX depth and the reference price. |
| `src/lib/api/ledger.ts`, `bell-gap.ts`, `snapshot.ts` | Precomputed snapshots in Workers KV. |
| `src/lib/api-catalog.ts` | The public API, described once; generates `/llms.txt`, `/llms-full.txt`, `/openapi.json`. |
| `src/app/api/*` | Route handlers (JSON). |
| `worker.ts` | Workers entry: OpenNext handler + weekday cron that rebuilds snapshots. |
| `mcp/server.mjs` | MCP server (stdio) over the public API. |
| `evidence/live/` | Saved live CMC responses with `sha256`, key removed. |

## Rules

- Never commit or log an API key. The key lives in Cloudflare secrets and local `.env` (gitignored).
- Missing values are `null`, never `0`. Don't fabricate a number to fill a gap.
- Anything not from CMC must be labelled as outside CMC (`verificationStatus: "external"`).
- Keep pure logic in `src/lib/*.ts` with a test; keep I/O in `src/lib/api/`.
- The README and JUDGE.md quote a dated ledger snapshot (7 Dec 2026). If you change a figure, change it everywhere and update the date.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
