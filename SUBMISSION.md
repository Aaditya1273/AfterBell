# Round 2 submission kit

Paste-ready text for the DoraHacks BUIDL page, the X post and the demo video. Figures are the snapshot of 7 Dec 2026, 16:02 UTC; check the live ledger before posting and update them if they moved.

---

## BUIDL page

**Name:** AfterBell by PULSE

**Tagline:** Know if a tokenized stock's price is real before you trade.

**Track:** Real World Assets

**Links:**
- Live: https://pulse.zen-web.workers.dev
- Code: https://github.com/notwen123/PULSE
- Judge in 60 seconds: https://github.com/notwen123/PULSE/blob/main/JUDGE.md
- Video: https://www.youtube.com/watch?v=PFT8FbPk0Cc
- Deck (PDF): https://drive.google.com/file/d/1V9UHDe65_juwTihzBXf5Bpp_O15Drt-X/view
- X post: (paste the post link)

### The problem

Tokenized stocks trade around the clock. The shares behind them don't: the US market is closed for about 135 of the 168 hours in a week. During those hours a token's price can't be checked against anything live, the deepest pool might not absorb your order, and the token itself might be an issuer note rather than a share. Apps show the price anyway.

### What it does

AfterBell is a pre-trade check. Pick a token, buy or sell, and an amount. It returns one verdict (`Fair now`, `Wait for the bell`, `Switch wrapper`, `Thin at this size`, `Not what the name says`, `Off fair price now` or `No price`), with the evidence underneath:
- the US market session, from the NYSE calendar;
- the token against the listed share;
- the price impact of your order across the token's three deepest DEX pools;
- the issuer's door: what you legally hold, how to redeem, and whether it's open where you live.

Every number has a receipt (endpoint, field, CMC timestamp, fetch time, credits, SHA-256), and `/api/evidence` serves the exact response so anyone can recompute it.

### What it found (7 Dec 2026)

- Over 15 weekend and holiday closures, closed-market prices of 14 tokens on seven stock RWAs missed the share's next open by a median 0.91% (190 windows). Only prices from hours the share can't trade are graded.
- They beat the last close as a forecast 61% of the time: the weekend price carries information, it just isn't the price until the bell.
- By issuer: Backed (xStocks) 0.80%, bStocks 0.80%, Ondo 1.04%, over different stocks and window counts, so not a ranking.
- Tesla, 4 → 7 Dec: the share closed at $410.65 and reopened at $370.61 (−9.75%). TSLAx traded between $402.63 and $414.68 while the market was shut and only fell with Monday's pre-market. A weekend buyer paid a median 10.2% over the reopen.
- NVIDIA, same closure: closed $138.81, reopened $129.60 (−6.6%). NVDAx sat a median 3.9% above the reopen, against the stale close's 7.1%.
- The ledger sets the verdict's band: for Tesla, ±3.8% on weekends (covered 82% of 28 graded windows) and ±1.5% overnight (80% of 92), instead of a fixed ±2%.

### CoinMarketCap endpoints used

| Endpoint | Used for | Credits |
|---|---|---|
| `/v5/real-world-assets/map` | Ticker → `rwa_id` | 0 |
| `/v5/real-world-assets/info` | Company facts | 1 |
| `/v5/real-world-assets/quotes/latest` | Each token's price and issuer, the tokenized average | 1 |
| `/v5/real-world-assets/assets/list` | All RWAs, the ledger basket | 1 |
| `/v5/real-world-assets/issuers/list`, `/issuers` | Issuers and their tokens | 1 |
| `/v2/cryptocurrency/info` | Chains and contract addresses | 1 |
| `/v1/dex/token/pools` (new) | Exit depth and pool freshness | 0 (keyless) |
| `/v1/k-line/candles` (new) | Closed-market token history | 5 |
| `/v2/cryptocurrency/ohlcv/historical` (new) | Attempted: plan error on Basic, so k-line candles are used | — |
| `/v1/global-metrics/quotes/latest`, `/v3/fear-and-greed/latest`, `/v1/altcoin-season-index/latest` | Market context | 1 each |

### Evidence of a real API call: code and response

All calls go through one server-only client, `src/lib/api/cmc.ts` (fetch at line 105, response hashed at line 160). A live `/v1/k-line/candles` response captured on 7 Dec 2026 (`evidence/live/kline-candles.json`, 500 candles, hash reproduces):

```json
{ "status": { "timestamp": "2026-12-07T13:46:10.280Z", "error_code": "0", "elapsed": 572, "credit_count": 5 },
  "data": ["... 498 earlier candles ...", [410.03, 411.51, 363.39, 375.30, 2865846.25, 1796630400000, 413], "..."] }
```

`npm run verify` checks the live site and re-fetches a live depth receipt from `/api/evidence` and recomputes its SHA-256, and recomputes 12 saved response hashes with its own code: 18/18 pass.

### What the API made possible

Stable `rwa_id` and `crypto_id` namespaces put an asset, its tokens, issuers and every chain on one page (Tesla: 10 tokens, 9 issuers, 14 chains). `quotes/latest` returns the aggregate and every wrapper in one call. Contract addresses from `/v2/cryptocurrency/info` join each token to its DEX pools and candles, so the exit check and the Reopen Ledger need no other on-chain provider.

### Where it got in the way

1. No price on `tradfi_markets[]`, so the listed share needs a source outside CMC.
2. No `last_updated` per token in `quotes/latest`; a frozen feed looks live.
3. No unit or multiplier per token; some wrappers price as N shares.
4. OHLCV history isn't on the configured plan; we fall back to k-line candles.
5. Keyless DEX calls from Cloudflare Workers hit 429 immediately (shared egress IPs).
6. Two different OHLCV response shapes in the docs.

Details and repro calls: https://github.com/notwen123/PULSE/blob/main/FEEDBACK.md

### Pre-existing work and what is new

PULSE entered Round 1 as an identity-and-receipts layer (Passports, receipts, an Evidence API). Everything about trading against the market clock is new in Round 2, built from 29 Nov 2026: the session clock, the AfterBell check, the exit check on `/v1/dex/token/pools`, the Reopen Ledger and bell gap on `/v1/k-line/candles`, the issuer door registry, recomputable receipts, the MCP server, scheduled snapshots with health checks, llms.txt and OpenAPI, and a full redesign. Commit list: https://github.com/notwen123/PULSE/blob/main/docs/built-for-round-2.md

### For AI agents

`/llms.txt`, `/openapi.json` and an MCP server (`pre_trade_check`, `market_session`, `door_status`, `reopen_grade`). The CMC key stays on PULSE's server.

---

## X post (after the BUIDL page exists)

> Tokenized stocks trade all weekend. The shares behind them don't.
>
> Built AfterBell on the @CoinMarketCap API: before you buy a token like TSLAx, it checks the price against the real share, the market clock and pool depth, with a receipt for every number.
>
> This weekend TSLAx held near $410 while Tesla reopened at $370.61 (−9.75%). Over 15 market closures, closed-market token prices missed the next open by a median 0.91%.
>
> Live: https://pulse.zen-web.workers.dev
> BUIDL: (link) · Demo: (link)
>
> #BuildwithCMC

Attach `docs/screenshots/bell-gap.jpg`.

---

## Demo video (2:30, with YouTube chapters)

| Time | Show | Say |
|---|---|---|
| 0:00 | Landing hero, live verdict | "Tokenized stocks trade all weekend. The shares behind them don't. AfterBell tells you if a token's price is real before you trade." |
| 0:15 | Scroll the bell gap | "This weekend: Tesla closed Friday at $410 and reopened Monday at $370, down almost 10%. TSLAx sat near $410 the whole weekend and only moved with Monday's pre-market. Anyone who bought it on Saturday paid 10% too much." |
| 0:40 | Reopen Ledger | "Across 15 closures and 14 tokens, closed-market prices missed the next open by a median 0.91%. They still beat the stale close six times in ten, and the check uses each stock's own history to set how far is too far." |
| 1:05 | Passport → AfterBell: change to $25,000, sell, another token | "One verdict for this token, this side, this size, right now: the session, the share, the pool, the issuer's door." |
| 1:35 | Click a numbered receipt, then `/api/evidence` | "Every number has a receipt. PULSE serves the exact CoinMarketCap response, so anyone can recompute the hash." |
| 1:55 | Terminal: `npm run verify`, then the MCP tool in an agent | "One command checks the live site. Agents get the same check over an API and MCP." |
| 2:15 | README → Where it got in the way | "What the API made possible, and where it got in the way, with repro calls for the CMC team." |
