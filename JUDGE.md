# Judging AfterBell by PULSE

**One line:** a free pre-trade check for tokenized stocks that tells you whether a token's price is real right now (against the listed share and the US market session), whether you can exit at your size, and how prices like it ended at past reopens, with a recomputable CoinMarketCap receipt for every number.

**Track:** Real World Assets · **Live:** https://pulse.zen-web.workers.dev · **Video:** https://www.youtube.com/watch?v=PFT8FbPk0Cc · **Deck:** https://drive.google.com/file/d/1V9UHDe65_juwTihzBXf5Bpp_O15Drt-X/view · **Repo:** https://github.com/notwen123/PULSE

## The 60-second path

1. Open https://pulse.zen-web.workers.dev. The hero is a live check of Tesla's largest token, rendered from CMC data on this visit. Tap a numbered chip to open its receipt.
2. Scroll the dark band: the latest US market closure, hour by hour. The share freezes at the close, the token keeps trading, the reopen grades it.
3. Open https://pulse.zen-web.workers.dev/passport/14#afterbell. Change the side, the amount (try $25,000) or the token, and watch the verdict and its evidence change.
4. Run `npm ci && npm run verify`. It checks the live site and recomputes receipt hashes with its own code. Expected: `18/18 passed` (as of 7 Dec 2026).

## Criteria → evidence

| Criterion (RWA track) | Where to look |
|---|---|
| **Does it work (30)** | Live site above. `npm run verify`: health, a live verdict, an independently recomputed SHA-256, the ledger, agent docs, and 12 saved CMC responses whose hashes reproduce ([`scripts/verify.mjs`](scripts/verify.mjs)). [`/api/health`](https://pulse.zen-web.workers.dev/api/health) is 200 only when the scheduled snapshots are fresh. CI runs lint, 70 tests and a build on every push (badge in the README). |
| **Usefulness to someone tracking tokenised assets (25)** | One verdict for *this token, this side, this size, right now* ([`src/lib/verdict.ts`](src/lib/verdict.ts)). It covers the market session ([`src/lib/session.ts`](src/lib/session.ts)), exit depth, the issuer's door and legal form for your region ([`src/lib/doors.ts`](src/lib/doors.ts)), and the [Reopen Ledger](https://pulse.zen-web.workers.dev/ledger): across 15 closures, closed-market prices missed the next open by a median 0.91% (snapshot 7 Dec 2026, 16:02 UTC; only hours when the share can't trade are graded). On 7 Dec, TSLAx held near $410 all weekend while Tesla reopened 9.75% lower at $370.61. |
| **Interesting use of the API (20)** | Joins four CMC endpoint families: RWA quotes, crypto info (contract addresses), DEX pools and k-line candles, plus OHLCV when the plan allows. The ledger feeds the verdict: while the market is shut, the fair band is calibrated from how far closed-market prices actually missed past reopens using the asset's own windows when it has at least 12. For Tesla: ±3.8% on weekends (covered 82% of 28 graded windows) and ±1.5% overnight (80% of 92). The check shows the band and its coverage while the market is shut.. Every receipt can be recomputed from the exact response served at [`/api/evidence`](https://pulse.zen-web.workers.dev/api/evidence?endpoint=/v3/fear-and-greed/latest). Table: [README → CoinMarketCap endpoints used](README.md#coinmarketcap-endpoints-used). |
| **Code quality and documentation (15)** | TypeScript strict; pure, tested logic (verdict, session, ledger, doors, freshness, receipts); one server-only CMC client ([`src/lib/api/cmc.ts`](src/lib/api/cmc.ts)); no keys in the repo. [README](README.md), [AGENTS.md](AGENTS.md), [ENDPOINTS_USED.md](ENDPOINTS_USED.md), [FEEDBACK.md](FEEDBACK.md), [COMPARISON.md](COMPARISON.md). |
| **Presentation (10)** | A redesigned site whose hero is a live answer, one scroll-driven chart of a real closure, and an answer-first FAQ. Agent-readable via [llms.txt](https://pulse.zen-web.workers.dev/llms.txt), [OpenAPI](https://pulse.zen-web.workers.dev/openapi.json) and an MCP server. |

## Required items

| Requirement | Where |
|---|---|
| Public repository | https://github.com/notwen123/PULSE |
| Working demo | https://pulse.zen-web.workers.dev |
| CMC endpoints named | [README → CoinMarketCap endpoints used](README.md#coinmarketcap-endpoints-used), [ENDPOINTS_USED.md](ENDPOINTS_USED.md) |
| Evidence of a real API call: code and response | [README → Evidence](README.md#evidence-of-a-real-api-call-code-and-response), [`evidence/live/`](evidence/live/) |
| What the API made possible, and where it got in the way | [README](README.md#what-the-api-made-possible), [FEEDBACK.md](FEEDBACK.md) |
| New CMC integration, clearly identified (returning project) | [README → Pre-existing work and what is new](README.md#pre-existing-work-and-what-is-new), [docs/built-for-round-2.md](docs/built-for-round-2.md) |

## Honest limits

The listed-share price is the one input from outside CMC (labelled `external`). Price impact is a constant-product estimate across the three deepest pools, so on concentrated-liquidity pools it can overstate or understate; the verdict says "Thin at this size", not "can't exit". `/v2/cryptocurrency/ohlcv/historical` is attempted but blocked on the Basic plan (evidence saved); history comes from k-line candles. Issuer doors cover five issuers as of 17 Nov 2026. The ledger covers the top six stock RWAs. Not investment advice; PULSE never trades.
