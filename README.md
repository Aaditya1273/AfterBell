<div align="center">

# AfterBell

### Know if a tokenized stock's price is real before you trade, and whether you can get out at your size.

![Track](https://img.shields.io/badge/Long%20Tail-Trading%20%26%20Financial%20Markets-7B3FE4)
![Data](https://img.shields.io/badge/data-CoinGecko%20API-8DC63F)
![Chain](https://img.shields.io/badge/chain-Solana-14F195)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

**[Live app](https://afterbell.zen-web.workers.dev)** · **[Check a Solana wallet](https://afterbell.zen-web.workers.dev/wallet)** · **[Judge it in 60 seconds](JUDGE.md)** · **[For AI agents](https://afterbell.zen-web.workers.dev/llms.txt)**

</div>

Tokenized stocks trade around the clock on Solana. The shares behind them don't: the US market is shut about 135.5 of the 168 hours in a week. In those hours nothing live confirms a token's price, and a Solana pool that looks deep can't absorb a real position.

**AfterBell** answers one question before a trade: *is this token's price real right now, for my side and my size?* It checks the token against the listed share and the US market clock, sizes your order against the Solana pools you would trade into, shows what the token legally is, and grades past closed-market prices against where the share actually reopened. Connect a Solana wallet and it does this for every tokenized stock you hold.

Built for **Long Tail: a CoinGecko API Hackathon on Solana**, Trading & Financial Markets track.

| | |
|---|---|
| ![The live AfterBell check on the home page](docs/screenshots/home.jpg) | ![A Solana wallet's tokenized stocks, each checked as a sell](docs/screenshots/wallet.jpg) |
| **A live check on every visit.** Tesla's largest token against the share, with a receipt for each number. | **Solana wallet check.** Every tokenized stock in a wallet, each checked as a sell of the whole position. |
| ![Sell $25,000 of TSLAx: thin at this size, with the Solana pools behind it](docs/screenshots/check.jpg) | ![The Reopen Ledger: closed-market prices graded against the next open](docs/screenshots/ledger.jpg) |
| **Sell $25,000 of TSLAx.** "Thin at this size": the 3 deepest Solana pools (Raydium CLMM first) would move about 2.1%. | **Reopen Ledger.** Every closed-market price graded against the next open; it sets how far is too far. |

## What it found

Snapshot of **12 Dec 2026, 07:29 UTC**. The live [Reopen Ledger](https://afterbell.zen-web.workers.dev/ledger) rebuilds after every US open. Only prices from hours when the share can't trade are graded.

- **Tesla, 4 → 7 Dec 2026.** The share closed at $410.65 and reopened at $370.81 (−9.7%). TSLAx sat a median **10.07% above that reopen** while the market was shut. Nothing on screen warned weekend buyers.
- **Over 90 days**, 896 closed-market windows of 14 Solana-deployed tokens (xStocks and Ondo) on seven stocks missed the share's next open by a median **1.17%**: 1.71% on weekends, 1.00% overnight. They beat the stale close as a forecast 56% of weekends.
- **The band learns.** While the market is shut, the fair band comes from the asset's own graded misses: for Tesla **±3.7%** on weekends (covered 82% of 28 windows), in place of a guessed fixed band.
- **Exits are the hidden risk.** A public Solana wallet holding about $10.5M of tokenized stocks could not sell its $1.7M NVDAx position into Solana pools without moving them about 52%. AfterBell says so and points to the issuer's redemption door.
- **Coverage:** 1,059 tokenized assets, 3,018 tokens from 33 issuers on CoinGecko; **1,079 of those tokens live on Solana**.

## How it works

Pick a token, buy or sell, and an amount. AfterBell returns one verdict, the first that applies:

| Verdict | Meaning |
|---|---|
| **Fair now** | Inside the fair band for your side and size |
| **Wait for the bell** | Market shut, price outside the closed-market band; only the reopen can confirm it |
| **Off fair price now** | Market open, token away from the live share |
| **Switch wrapper** | Another token on the same share is closer to fair and deep enough |
| **Thin at this size** | Your order would move the deepest Solana pools too far |
| **Not what the name says** | One token trades like several shares, or far below one |
| **No price** | Unknown, never shown as zero |

Under every verdict: the US session (NYSE calendar), the token against the share, the impact of your order on the 3 deepest pools, and the issuer's door (what you legally hold, how to redeem, whether it's open where you live). Every number carries a receipt: endpoint, field, CoinGecko timestamp, fetch time and a SHA-256 of the response, and `/api/evidence` serves that exact response so anyone can recompute it.

## How CoinGecko API is used

CoinGecko data is the product: every verdict, wallet check and ledger grade is computed from it. One server-only client ([`src/lib/api/coingecko.ts`](src/lib/api/coingecko.ts)) handles the key, timeouts, retries, error mapping and the response hash.

| Endpoint | Used for |
|---|---|
| `/rwas/list` | Search: every RWA (stocks, ETFs, commodities) by name and ticker |
| `/rwas/markets` | All-RWAs page, ranking by tokenized market cap, the ledger basket |
| `/rwas/{id}?tokens=true&tokenized_market_data=true` | Every token of an asset with its issuer and **its Solana mint**, plus the tokenized aggregate |
| `/rwas/issuers/list`, `/rwas/issuers/{id}` | Issuers and their tokens |
| `/coins/markets` | Each token's price, market cap, volume and logo, in one batched call |
| `/coins/{id}/market_chart` | 90 days of hourly token prices for the Reopen Ledger and the bell-gap chart |
| `/onchain/networks/solana/tokens/{address}/pools` | **Exit depth**: the deepest Solana pools (Raydium, Orca, Meteora…) and their 24h volume |
| `/onchain/wallets/{address}/balances?networks=solana` | **Wallet check**: the tokenized stocks a Solana wallet holds, valued in USD |
| `/global` | Market context |

The one input from outside CoinGecko is the listed share's own price (Yahoo Finance). It is always labelled `external`, never `verified`. CoinGecko data is attributed wherever it is shown, with a link to CoinGecko. Saved live responses with their hashes are in [`evidence/live/`](evidence/live/).

## How Solana is used

- **Exit depth on Solana.** For each token AfterBell reads its Solana mint from `/rwas/{id}`, then the token's Solana pools from CoinGecko onchain data, and sizes your order against the 3 deepest (a router splits an order across them). That is where "Thin at this size" comes from.
- **Solana wallet check** ([`/wallet`](https://afterbell.zen-web.workers.dev/wallet)). Connect Phantom or Solflare, or paste any address. AfterBell reads the wallet's Solana balances through CoinGecko, matches each tokenized stock to the asset it tracks (1,079 Solana tokens indexed), and checks the six largest positions as a sell of the whole position. Read-only: it asks the wallet for its public key and never asks it to sign.
- **Solana first everywhere.** The Reopen Ledger grades Solana-deployed tokens first, and the bell-gap chart follows the largest Solana token.

## What was built from 1 Dec 2026

AfterBell is an existing project. Its pre-trade check (session clock, share reference, issuer door registry, verdict logic) was first built for an earlier, separate hackathon on another data provider. **For Long Tail, built from 12 Dec 2026:**

- **The Solana wallet check (new, separate feature):** `/wallet`, `/api/wallet`, the `wallet_check` MCP tool, and the 1,079-token Solana index (`scripts/build-coverage.mjs`, `src/data/coverage.json`).
- **The whole data layer moved to the CoinGecko API:** a new client, RWA, token, issuer and price normalizers, and tests for them.
- **Solana exit depth** from CoinGecko onchain pools, in place of the previous DEX source.
- **The Reopen Ledger and bell gap** regraded from CoinGecko hourly token history, Solana tokens first.
- **New coverage, attribution and agent docs:** 1,059 tokenized assets, CoinGecko attribution on every data view, llms.txt, OpenAPI and MCP updated, and a new deployment.

The full history is in this repo's commits, starting 12 Dec 2026.

## Run it

```bash
git clone https://github.com/Aaditya1273/AfterBell && cd AfterBell
npm ci
cp .env.example .env.local      # then set COIN_GECKO_API_KEY (Analyst plan or above)
npm run dev                     # http://localhost:3000
```

```bash
npm test          # 54 unit tests, no network
npm run lint      # eslint + tsc
npm run verify    # checks the LIVE site and recomputes receipt hashes with its own code (17 checks, no key needed)
npm run evidence  # re-captures live CoinGecko responses into evidence/live/ (needs the key)
npm run coverage  # rebuilds the tokenized-asset and Solana token index (needs the key)
npm run deploy    # Cloudflare Workers (OpenNext); set the key with `npx wrangler secret put COIN_GECKO_API_KEY`
```

Stack: Next.js 16 on Cloudflare Workers (OpenNext), Workers KV for snapshots, a weekday cron at 14:45 UTC that regrades the ledger after the US open.

## For AI agents

- `GET /api/check?rwa_id=tesla&side=sell&size=25000`: the verdict, evidence rows and receipts as JSON.
- `GET /api/wallet?address=<solana address>`: every tokenized stock in a wallet, checked.
- [`/llms.txt`](https://afterbell.zen-web.workers.dev/llms.txt), [`/openapi.json`](https://afterbell.zen-web.workers.dev/openapi.json), and an MCP server with five tools (`pre_trade_check`, `wallet_check`, `market_session`, `door_status`, `reopen_grade`):

```bash
claude mcp add afterbell -e AFTERBELL_URL=https://afterbell.zen-web.workers.dev -- node mcp/server.mjs
```

The CoinGecko key stays on AfterBell's server; agents only call the public API.

## Honest limits

- The listed-share price comes from outside CoinGecko and is labelled so.
- Price impact is a constant-product estimate across the three deepest pools. On concentrated-liquidity pools it can be off either way, so the verdict says "Thin at this size", not "can't exit".
- Issuer doors cover five issuers (checked 17 Nov 2026). The ledger grades the six largest tokenized stocks plus Tesla.
- The wallet check runs the full check on the six largest positions; the rest are listed with their value.
- Not investment advice. AfterBell never places trades.

## License

MIT. Data by [CoinGecko](https://www.coingecko.com/en/api?utm_source=afterbell&utm_medium=referral).
