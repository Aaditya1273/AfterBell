# Judging AfterBell

**One line:** the safety check for tokenized stocks on Solana. Before a trade it says whether a token's price is real right now (against the listed share and the US market clock) and whether you can get out at your size (against the Solana pools that pay cash). Then it covers the two weekend risks a chart doesn't show: a loan against the stock liquidated by the reopen gap (**Liquidation Shield**, real Kamino loans), and a meme-coin pool printing a fake stock price (**Pool Guard** and **Squeeze Watch**). Every number has a CoinGecko receipt you can recompute in your browser.

**Track:** Long Tail · Trading & Financial Markets · **Live:** https://afterbell.zen-web.workers.dev · **Repo:** https://github.com/Aaditya1273/AfterBell

## The 60-second path

1. Open https://afterbell.zen-web.workers.dev/shield and press **Try a public borrower**. It shows a real Kamino loan against TSLAx that liquidates 6.9% lower. Tesla's 7 Dec reopen fell 9.7% (the red bar), so AfterBell says to repay about $1,000.
2. Open https://afterbell.zen-web.workers.dev/squeeze. It lists every Solana pool that pairs a meme coin with a tokenized stock, flagged live, including meme tokens named "NVIDIA" and "AMAZON".
3. Open https://afterbell.zen-web.workers.dev. The hero is a live check of Tesla's largest token. Tap a numbered chip, then **Verify in your browser**: the SHA-256 is recomputed with Web Crypto on your machine.
4. Open https://afterbell.zen-web.workers.dev/wallet and press **Try a public wallet** (or connect Phantom). Every tokenized stock in that Solana wallet, each checked as a sell of the whole position.
5. Open https://afterbell.zen-web.workers.dev/passport/tesla#afterbell. Choose Sell and $25,000: "Thin at this size", from the 3 deepest cash pools. The Pool guard row shows that 9 of the 20 pools pay in meme coins.
6. Run `npm ci && npm run verify`. It checks the live site and recomputes receipt hashes with its own code. It also confirms, from the hashed CoinGecko response itself, that every pool counted as depth pays cash, and recomputes the Shield's buffer. Expected: `21/21 passed` (12 Dec 2026).

## Criteria → evidence

| What judges look for | Where to look |
|---|---|
| **Usefulness:** a real problem for a specific user | A holder of tokenized stocks on Solana, deciding at 3 AM on a Saturday. On 4 → 7 Dec 2026 TSLAx sat a median 10.07% above Monday's open ($370.81 after a $410.65 close). A public wallet holding about $10.5M of tokenized stocks could not sell its $1.7M NVDAx into Solana pools without moving them about 52%. A public Kamino borrower's TSLAx loan has a 6.9% buffer that last weekend's −9.7% reopen would have wiped out. AfterBell answers *before* the trade, and before the weekend: [`src/lib/verdict.ts`](src/lib/verdict.ts), [`/wallet`](https://afterbell.zen-web.workers.dev/wallet). |
| **CoinGecko data at work** | Nine endpoint families drive every number: `/rwas/*` for assets, tokens, issuers and each token's Solana mint; `/coins/markets` for prices; `/coins/{id}/market_chart` for 90 days of hourly history; `/onchain/networks/solana/tokens/{address}/pools` (both sides included) for exit depth and Pool Guard; `/onchain/pools/megafilter` with `quote_token_preset=rwa_stock` for Squeeze Watch; `/onchain/wallets/{address}/balances` for the wallet check. See [README → How CoinGecko API is used](README.md#how-coingecko-api-is-used). Every value has a recomputable receipt ([`/api/evidence`](https://afterbell.zen-web.workers.dev/api/evidence?endpoint=/global)). |
| **Execution:** works end to end, runnable from the README | Live on Cloudflare Workers. `npm run verify` (21 checks against the live site), `npm test` (66 tests), CI-style lint and type check. [`/api/health`](https://afterbell.zen-web.workers.dev/api/health) is 200 only when the scheduled snapshots are fresh. Setup: [README → Run it](README.md#run-it). |
| **Solana integration** | Liquidation Shield reads real loans in Kamino's xStocks lending markets on Solana. Pool Guard classifies every Solana pool's other side (cash, tokenized stock, meme coin). Squeeze Watch scans Solana's meme/stock pools. Exit depth comes from Solana cash pools (Raydium, Orca, Meteora) via CoinGecko onchain data; a Solana wallet check (connect Phantom or Solflare, read-only, or paste any address); 1,079 Solana tokenized-stock tokens indexed; the ledger grades Solana tokens first. [README → How Solana is used](README.md#how-solana-is-used). |
| **Design and demo** | One verdict in plain words with the evidence underneath; a scroll-driven chart of a real closure; a wallet view sized to real positions. Agent-ready: [llms.txt](https://afterbell.zen-web.workers.dev/llms.txt), [OpenAPI](https://afterbell.zen-web.workers.dev/openapi.json), an MCP server with seven tools (including `liquidation_shield` and `squeeze_watch`). The ledger is downloadable as CSV. |
| **This track's lens:** are the numbers right, and is the risk handled? | Numbers: each has a receipt with its endpoint, JSON field and SHA-256; the reference price outside CoinGecko is labelled `external`; missing values are null, never 0. Risk: a loan's buffer is graded against every closure (worse of the reopen gap and the token's closed-market low), with the repayment that survives the worst; meme-paired pools never count as exit depth; the fair band is calibrated from graded reopens (Tesla ±3.7% on weekends, covered 82% of 28 windows); exit impact is sized to the real position; unit mismatches (one token = N shares) are flagged, not averaged. |

## Required items

| Requirement | Where |
|---|---|
| Live app | https://afterbell.zen-web.workers.dev |
| Public repo | https://github.com/Aaditya1273/AfterBell |
| README: setup and `.env.example` | [README → Run it](README.md#run-it), [`.env.example`](.env.example) |
| "How CoinGecko API is used" | [README](README.md#how-coingecko-api-is-used) |
| "How Solana is used" | [README](README.md#how-solana-is-used) |
| Screenshots | [`docs/screenshots/`](docs/screenshots/), shown in the README |
| Existing project: what was built from 1 Dec | [README → What was built from 1 Dec 2026](README.md#what-was-built-from-1-dec-2026) |
| CoinGecko attribution wherever data is shown | Footer on every page, beside each data view, in every receipt |
| No committed keys | The key lives in Cloudflare secrets and a gitignored `.env.local` |

## Honest limits

The listed-share price is the one input from outside CoinGecko. Price impact is a constant-product estimate across the three deepest pools, so the verdict says "Thin at this size", not "can't exit". Issuer doors cover five issuers as of 17 Nov 2026. The ledger grades the six largest tokenized stocks plus Tesla. The wallet check runs the full check on the six largest positions. The Liquidation Shield reads Kamino's two xStocks markets (loan data outside CoinGecko). It uses one blended liquidation threshold per loan and assumes the stock collateral moves together; it grades history, not a forecast. Squeeze Watch scans 60 pools per refresh, and a flag means risky, not proven manipulation. AfterBell is an existing project: its pre-trade check predates the hackathon, and what is new from 1 Dec is listed in the README. Not investment advice; AfterBell never trades.
