<div align="center">

<img src="public/brand/pulse-banner.png" alt="PULSE" width="100%" />

# AfterBell by PULSE

### Know if a tokenized stock's price is real before you trade.

[![CI](https://github.com/notwen123/PULSE/actions/workflows/ci.yml/badge.svg)](https://github.com/notwen123/PULSE/actions/workflows/ci.yml)
[![Health](https://github.com/notwen123/PULSE/actions/workflows/health.yml/badge.svg)](https://github.com/notwen123/PULSE/actions/workflows/health.yml)
![Track](https://img.shields.io/badge/Track-Real%20World%20Assets-1b211d)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

**[Live app](https://pulse.zen-web.workers.dev)** · **[Watch the film (3 min)](https://www.youtube.com/watch?v=PFT8FbPk0Cc)** · **[Deck (PDF)](https://drive.google.com/file/d/1V9UHDe65_juwTihzBXf5Bpp_O15Drt-X/view)** · **[Judge it in 60 seconds](JUDGE.md)** · **[For AI agents](https://pulse.zen-web.workers.dev/llms.txt)** · **[API feedback for CMC](FEEDBACK.md)**

</div>

Tokenized stocks trade around the clock. The shares behind them don't: the US market is closed for about 135 of the 168 hours in a week. **AfterBell** tells you, before you buy or sell a token like TSLAx or AAPLon, whether its price is real right now, whether you can get out at your size, and how prices like it ended at past reopens. Every number links to the CoinMarketCap API response it came from.

## What it found

Snapshot of **7 Dec 2026, 16:02 UTC**. The live [Reopen Ledger](https://pulse.zen-web.workers.dev/ledger) rebuilds after every US open, so its numbers move. Only prices printed while the share can't trade at all (overnight, weekends, holidays) are graded; pre-market and after-hours prices are left out because the share itself is trading then.

- Over **15 weekend and holiday closures**, closed-market prices of **14 tokens** on seven stock RWAs (the top six by CMC rank on the build day, AAPL, GOOGL, MSFT, NVDA, AMZN, TSM, plus Tesla) missed the share's next open by a **median 0.91%** (190 graded windows).
- They still **beat the last close as a forecast 61% of the time**. The weekend price carries information; it just isn't the price until the bell rings.
- Weekend buyers paid a median **−0.28%** versus the open: no systematic premium, but wide misses in both directions.
- By issuer, over the same windows: **Backed (xStocks) 0.80%**, **bStocks 0.80%**, **Ondo 1.04%**. These cover different stocks and window counts, so treat the gaps as noise, not a ranking.
- **Tesla, 4 → 7 Dec:** the share closed at **$410.65** and reopened at **$370.61 (−9.75%)**. TSLAx traded between **$402.63 and $414.68** while the market was shut, and only fell to $375 with Monday's pre-market. A weekend buyer paid a median **10.2% over** the reopen. This is the case for `Wait for the bell`.
- **NVIDIA, same closure:** closed **$138.81**, reopened **$129.60 (−6.6%)**. NVDAx sat a median **3.9%** above the reopen against the stale close's 7.1%: the token priced in about half the drop before the bell.
- **The ledger sets the verdict's band.** For Tesla, ±3.8% covered 82% of its 28 graded weekend windows and ±1.5% covered 80% of its 92 overnight windows, so the check uses those bands instead of a fixed ±2%.

## What it does

| | |
|---|---|
| **Pre-trade check** | Pick a token, buy or sell, an amount. One verdict: `Fair now`, `Wait for the bell`, `Switch wrapper`, `Thin at this size`, `Not what the name says`, `Off fair price now` or `No price`, with the evidence rows and receipts underneath. |
| **Session clock** | Regular, pre-market, after-hours, overnight, weekend or holiday, from the NYSE calendar. A closed market widens the fair band and says so. |
| **Exit check** | Combined depth of the token's three deepest DEX pools (what a router can reach) and the price impact of your order; pools with no trades in 24 hours are flagged. |
| **Issuer door** | What you legally hold (SEC custodial vs synthetic), how to redeem, minimums, and whether it's open where you live. Sourced to issuer documents, dated. |
| **Reopen Ledger** | Every closed-market price of the last ~90 days graded against the next open, by token and issuer. |
| **Receipts you can recompute** | Endpoint, field, CMC timestamp, fetch time, credits and SHA-256 of the response. `/api/evidence` serves that exact response. |
| **For agents** | JSON API, [OpenAPI 3.1](https://pulse.zen-web.workers.dev/openapi.json), [llms.txt](https://pulse.zen-web.workers.dev/llms.txt), and an MCP server with four tools. |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/landing.jpg" alt="Landing: a live AfterBell verdict for TSLAx" /><br/><sub><b>Landing.</b> The hero is a live check rendered from real data on every visit.</sub></td>
<td width="50%"><img src="docs/screenshots/bell-gap.jpg" alt="The bell gap chart" /><br/><sub><b>The bell gap.</b> Scroll through the latest closure hour by hour, graded at the reopen.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/afterbell.jpg" alt="AfterBell pre-trade check" /><br/><sub><b>AfterBell.</b> Verdict, evidence rows, numbered receipts, the issuer's door.</sub></td>
<td width="50%"><img src="docs/screenshots/ledger.jpg" alt="Reopen Ledger" /><br/><sub><b>Reopen Ledger.</b> Closed-market prices graded against the next open.</sub></td>
</tr>
</table>

## Verify in 60 seconds

```bash
git clone https://github.com/notwen123/PULSE && cd PULSE && npm ci
npm run verify   # 5 live checks (incl. an independent SHA-256 recompute of a live receipt) + an end-to-end re-fetch of a live depth receipt + 12 saved-evidence hash checks: 18/18 on 7 Dec 2026
```

Or with curl:

```bash
curl -s https://pulse.zen-web.workers.dev/api/health            # {"ok":true, ...snapshot ages}
curl -s "https://pulse.zen-web.workers.dev/api/check?rwa_id=14"  # {"verdict":{"code":"FAIR_NOW",...},"receipts":{...}}
curl -s "https://pulse.zen-web.workers.dev/api/evidence?endpoint=/v3/fear-and-greed/latest"  # the exact CMC response + its sha256
```

[JUDGE.md](JUDGE.md) maps each judging criterion to the file or link that proves it.

## CoinMarketCap endpoints used

| Endpoint | Used for | Cadence | Credits |
|---|---|---|---|
| `/v5/real-world-assets/map` | Ticker or name → `rwa_id` | per search, cached 5 min | 0 |
| `/v5/real-world-assets/info` | Company facts on the Passport | cached 15 min | 1 |
| `/v5/real-world-assets/quotes/latest` | Every token's price, issuer and the tokenized average | cached 60 s | 1 |
| `/v5/real-world-assets/assets/list` | All RWAs, the ledger basket | cached 60 s | 1 |
| `/v5/real-world-assets/issuers/list` | Issuers | cached 15 min | 1 |
| `/v5/real-world-assets/issuers` | One issuer's tokens | cached 15 min | 1 |
| `/v2/cryptocurrency/info` | Each token's chains and contract addresses | cached 24 h | 1 |
| `/v1/dex/token/pools` | **New in Round 2.** Exit depth for the pre-trade check | cached 5 min | 0 (keyless; the live receipt shows `credit_count: 0`) |
| `/v1/k-line/candles` | **New in Round 2.** Closed-market token history for the Reopen Ledger and bell gap | after each US open | 5 |
| `/v2/cryptocurrency/ohlcv/historical` | **Attempted, not used on this plan.** Preferred history source; the Basic plan returns a plan error ([`evidence/live/ohlcv-historical-plan-error.json`](evidence/live/ohlcv-historical-plan-error.json)), so PULSE falls back to k-line candles | probed once per build | — |
| `/v1/global-metrics/quotes/latest` | Market context on Pulse | cached 5 min | 1 |
| `/v3/fear-and-greed/latest` | Market context on Pulse | cached 15 min | 1 |
| `/v1/altcoin-season-index/latest` | Market context on Pulse | cached 15 min | 1 |

Full detail, fields read and response shapes: [ENDPOINTS_USED.md](ENDPOINTS_USED.md). The listed share's price is the one input from outside CMC (Yahoo Finance's public chart API); it is labelled `external` and never shown as verified.

## Evidence of a real API call: code and response

Every call goes through one server-only client, [`src/lib/api/cmc.ts`](src/lib/api/cmc.ts) (the fetch is at line 105; the response is fingerprinted at line 160):

```ts
res = await fetch(url, {
  headers,                                   // X-CMC_PRO_API_KEY, server-side only
  signal: AbortSignal.timeout(TIMEOUT_MS),
  next: { revalidate: opts.revalidate },
});
// ...
responseHash: responseHash(body),            // sha256 of the canonical JSON envelope
```

A live response, captured 7 Dec 2026 ([`evidence/live/kline-candles.json`](evidence/live/kline-candles.json), 500 candles, hash reproduces):

```json
{ "status": { "timestamp": "2026-12-07T13:46:10.280Z", "error_code": "0", "elapsed": 572, "credit_count": 5 },
  "data": ["... 498 earlier candles ...", [410.03, 411.51, 363.39, 375.30, 2865846.25, 1796630400000, 413], "..."] }
```

Reproduce it:

```bash
curl -G https://pro-api.coinmarketcap.com/v1/k-line/candles -H "X-CMC_PRO_API_KEY: $CMC_API_KEY" \
  --data-urlencode platform=solana --data-urlencode address=XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB --data-urlencode interval=4h
```

All 13 live captures are in [`evidence/live/`](evidence/live/) with the key removed: 12 responses with hashes, which `npm run verify` recomputes from each file, plus the OHLCV plan error.

## What the API made possible

- **Identity before price.** `rwa_id` and `crypto_id` are separate, stable namespaces, so one page can hold an asset (Tesla: 10 tokens from 9 issuers on 14 chains, as of 7 Dec 2026) and every chain its tokens live on, without guessing from tickers.
- **One call for the aggregate and every wrapper.** `quotes/latest` returns the tokenized average and each token's price and issuer together, which makes "this token vs its siblings vs the share" cheap.
- **On-chain depth and history from the same key.** DEX pools and k-line candles join to the RWA data through each token's contract addresses from `/v2/cryptocurrency/info`, so the exit check and the Reopen Ledger need no other on-chain provider.
- **Receipts for free.** The standard `status` envelope (`timestamp`, `credit_count`) became the backbone of every receipt.

## Where it got in the way

Each item is reproducible; details and repro calls in [FEEDBACK.md](FEEDBACK.md).

1. **No price for the listed share.** `tradfi_markets[]` has venue, ticker and URL but no price, so checking a token against its share needs a source outside CMC. *Suggestion:* add `tradfi_markets[].price` with its own `last_updated`.
2. **No per-token timestamp in `quotes/latest`.** A frozen token feed looks the same as a live one. *Suggestion:* `tokens[].last_updated`.
3. **No unit or multiplier per token.** Some wrappers price as N shares and dividend multipliers drift; PULSE infers clean multiples from price ratios. *Suggestion:* `tokens[].units_per_token`.
4. **OHLCV history is not on the free plan** (`evidence/live/ohlcv-historical-plan-error.json`, error "Your API Key subscription plan doesn't support this endpoint"). PULSE falls back to DEX k-line candles.
5. **The keyless DEX pool is per IP, and Cloudflare Workers share egress IPs**, so keyless DEX calls from a Worker are rate-limited almost immediately. PULSE sends them with the key.
6. **Two OHLCV shapes in the docs** (`time_period`/`interval` with `data[id].quotes[]`, and an `openTime`/`closeTime` tuple form); unclear which applies to which version.

## Pre-existing work and what is new

PULSE entered Round 1 ([BUIDL #49280](https://dorahacks.io/build/49280)) as an identity-and-receipts layer: Passports, receipts and an Evidence API. **Everything about trading against the market clock is new in Round 2**, built from 29 Nov 2026 onwards: the session clock, the AfterBell pre-trade check, the exit check on `/v1/dex/token/pools`, the Reopen Ledger and bell gap on `/v1/k-line/candles` (with OHLCV when the plan allows), the issuer door registry, recomputable receipts (`/api/evidence`), the MCP server, the scheduled snapshots and health checks, llms.txt and OpenAPI, and the redesign. The commit-by-commit list, and the command that regenerates it, is in [docs/built-for-round-2.md](docs/built-for-round-2.md). The Round 1 README is archived at [docs/round-1.md](docs/round-1.md).

## For AI agents

- [`/llms.txt`](https://pulse.zen-web.workers.dev/llms.txt) and [`/llms-full.txt`](https://pulse.zen-web.workers.dev/llms-full.txt): what PULSE is, rules for agents, every endpoint with curl examples.
- [`/openapi.json`](https://pulse.zen-web.workers.dev/openapi.json): OpenAPI 3.1, generated from the same catalog ([`src/lib/api-catalog.ts`](src/lib/api-catalog.ts)).
- MCP server (stdio, the CMC key stays on PULSE's server):

```bash
claude mcp add pulse -e PULSE_URL=https://pulse.zen-web.workers.dev -- node mcp/server.mjs
```

Tools: `pre_trade_check`, `market_session`, `door_status`, `reopen_grade`. Coding agents: start with [AGENTS.md](AGENTS.md).

## How the data stays fresh

| Data | How it's produced | Freshness target |
|---|---|---|
| Pre-trade check, Passport, token prices | Live per request; CMC responses cached for their documented update windows | Minutes; every receipt shows CMC's timestamp and the fetch time |
| Reopen Ledger, bell gap | Snapshots in Workers KV, rebuilt by a Cron Trigger at 14:45 UTC each weekday ([`worker.ts`](worker.ts), [`/api/cron/refresh`](src/app/api/cron/refresh/route.ts)) | Built after the most recent scheduled run ([`src/lib/freshness.ts`](src/lib/freshness.ts)) |

Readers always get the last good snapshot with its age ("Updated 3 hours ago"). [`/api/health`](https://pulse.zen-web.workers.dev/api/health) returns 503 when a snapshot misses its target, and [a GitHub Actions monitor](.github/workflows/health.yml) emails the owner.

## Architecture

```
Browser / agent ──▶ Cloudflare Worker (Next.js 16 via OpenNext)
                     ├─ pages + /api/* ──▶ lib/api/cmc.ts ──▶ CoinMarketCap Pro API (key server-side)
                     │                  └─▶ lib/api/reference.ts ──▶ listed-share price (outside CMC, labelled)
                     ├─ lib/verdict.ts, ledger.ts, session.ts, doors.ts   (pure, unit-tested)
                     ├─ Workers KV: CMC response cache + ledger/bell-gap snapshots
                     └─ Cron 14:45 UTC weekdays ──▶ /api/cron/refresh ──▶ new snapshots
```

## Run it locally

```bash
npm ci
cp .env.example .env    # add CMC_API_KEY; without it RWA pages show labelled demo data
npm run dev             # http://localhost:3000
npm test                # 70 tests (vitest)
npm run lint            # eslint + tsc --noEmit
npm run deploy          # OpenNext build + Cloudflare Workers deploy (wrangler login first)
```

## Limits, stated plainly

- PULSE checks data. It is not investment advice and never places trades.
- The listed-share price comes from Yahoo Finance's public chart API; a licensed feed would replace it for commercial use.
- Price impact is a constant-product estimate on the three deepest pools combined; concentrated-liquidity pools and aggregator routing can do better or worse.
- Issuer doors cover five issuers and are only as current as the date shown (17 Nov 2026); mint/redeem hours are "not stated" because no source gave them.
- The Reopen Ledger covers the top six stock RWAs and their two largest DEX-traded tokens each.

## Credits

Market data from [CoinMarketCap](https://coinmarketcap.com/api/). Photo of the NYSE at night by [Keenan Constance](https://www.pexels.com/@keenan-constance-545154/) on Pexels. Built for [Build with CMC: API Hackathon, Round 2](https://dorahacks.io/hackathon/coinmarketcap-api-202611). MIT licensed.
