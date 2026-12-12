<div align="center">

# AfterBell

### The safety check for tokenized stocks on Solana: is the price real, can you get out, will your loan survive the weekend, and is that pool a trap?

![Track](https://img.shields.io/badge/Long%20Tail-Trading%20%26%20Financial%20Markets-7B3FE4)
![Data](https://img.shields.io/badge/data-CoinGecko%20API-8DC63F)
![Chain](https://img.shields.io/badge/chain-Solana-14F195)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

**[Live app](https://afterbell.zen-web.workers.dev)** · **[Liquidation Shield](https://afterbell.zen-web.workers.dev/shield)** · **[Squeeze Watch](https://afterbell.zen-web.workers.dev/squeeze)** · **[Check a Solana wallet](https://afterbell.zen-web.workers.dev/wallet)** · **[Judge it in 60 seconds](JUDGE.md)** · **[For AI agents](https://afterbell.zen-web.workers.dev/llms.txt)**

</div>

Tokenized stocks trade around the clock on Solana. The shares behind them don't: the US market is shut about 135.5 of the 168 hours in a week. In those hours nothing live confirms a token's price, and a Solana pool that looks deep can't absorb a real position.

**AfterBell** answers one question before a trade: *is this token's price real right now, for my side and my size?* It checks the token against the listed share and the US market clock, sizes your order against the Solana pools you would trade into, shows what the token legally is, and grades past closed-market prices against where the share actually reopened. Connect a Solana wallet and it does this for every tokenized stock you hold.

Then it covers two weekend risks a price chart doesn't show:

- **Liquidation Shield.** Lending on Solana runs 24/7; the share doesn't. AfterBell reads your Kamino xStocks loan, finds where it liquidates, and grades it against every US market closure of the last 90 days: which reopens would have liquidated it, and what to repay so the worst one wouldn't.
- **Pool Guard and Squeeze Watch.** Anyone can pair a meme coin with a tokenized stock. Over an August weekend one [cornered half of tokenized HIMS on Robinhood Chain](https://thedefiant.io/news/tokens/a-memecoin-called-boner-has-cornered-half-the-tokenized-hims-and-hers-float) and printed $132.64 against a $28.84 close. The same pools exist on Solana today. AfterBell never counts a meme pool as an exit, and flags the fresh, thin, churned, pumped, look-alike and off-price ones.

Built for **Long Tail: a CoinGecko API Hackathon on Solana**, Trading & Financial Markets track.

| | |
|---|---|
| ![Liquidation Shield: a real Kamino TSLAx loan that the 7 Dec reopen would have liquidated](docs/screenshots/shield.jpg) | ![Squeeze Watch: meme coins paired against tokenized stocks on Solana, flagged live](docs/screenshots/squeeze.jpg) |
| **Liquidation Shield.** A real Kamino loan against TSLAx liquidates 6.9% lower; Tesla's 7 Dec reopen fell 9.7%. Repay about $1,000 to survive the worst closure. | **Squeeze Watch.** 42 of 60 meme/stock pools on Solana flagged high-risk, with $1.5M of 24h volume through them. |
| ![A Solana wallet's tokenized stocks, each checked as a sell](docs/screenshots/wallet.jpg) | ![Sell $25,000 of TSLAx: thin at this size, with the Solana pools behind it](docs/screenshots/check.jpg) |
| **Solana wallet check.** Every tokenized stock in a wallet, each checked as a sell of the whole position, plus its Kamino loans. | **Sell $25,000 of TSLAx.** "Thin at this size": the 3 deepest cash pools would move about 2.1%. Pool Guard: 9 of 20 pools pay in meme coins, not cash. |

## What it found

Snapshot of **12 Dec 2026, 07:29 UTC**. The live [Reopen Ledger](https://afterbell.zen-web.workers.dev/ledger) rebuilds after every US open. Only prices from hours when the share can't trade are graded.

- **Tesla, 4 → 7 Dec 2026.** The share closed at $410.65 and reopened at $370.81 (−9.7%). TSLAx sat a median **10.07% above that reopen** while the market was shut. Nothing on screen warned weekend buyers.
- **Over 90 days**, 896 closed-market windows of 14 Solana-deployed tokens (xStocks and Ondo) on seven stocks missed the share's next open by a median **1.17%**: 1.71% on weekends, 1.00% overnight. They beat the stale close as a forecast 56% of weekends.
- **The band learns.** While the market is shut, the fair band comes from the asset's own graded misses: for Tesla **±3.7%** on weekends (covered 82% of 28 windows), in place of a guessed fixed band.
- **A weekend can liquidate a loan.** A public Kamino loan of $12.4k against $20.1k of TSLAx liquidates if the collateral falls 6.9%. Tesla's 4 → 7 Dec closure moved −9.7%, so that weekend would have liquidated it. Repaying about $1,000 survives the worst of the last 64 closures with a 1.5× margin.
- **Half of a stock's pools aren't exits.** 9 of TSLAx's 20 Solana pools pair it with meme coins: about $81k that looks like depth but pays in a meme coin. Across Solana, Squeeze Watch flagged 42 of 60 meme/stock pools as high-risk, with $1.5M of 24h volume through them, including meme tokens named "NVIDIA" and "AMAZON".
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
| **Thin at this size** | Your order would move the deepest Solana pools that pay cash too far |
| **Not what the name says** | One token trades like several shares, or far below one |
| **No price** | Unknown, never shown as zero |

Under every verdict: the US session (NYSE calendar), the token against the share, the impact of your order on the 3 deepest pools that pay USDC or SOL, **Pool Guard** over every Solana pool of the token, and the issuer's door (what you legally hold, how to redeem, whether it's open where you live). Every number carries a receipt: endpoint, field, CoinGecko timestamp, fetch time and a SHA-256 of the response, and `/api/evidence` serves that exact response so anyone can recompute it.

## How CoinGecko API is used

CoinGecko data is the product: every verdict, wallet check and ledger grade is computed from it. One server-only client ([`src/lib/api/coingecko.ts`](src/lib/api/coingecko.ts)) handles the key, timeouts, retries, error mapping and the response hash.

| Endpoint | Used for |
|---|---|
| `/rwas/list` | Search: every RWA (stocks, ETFs, commodities) by name and ticker |
| `/rwas/markets` | All-RWAs page, ranking by tokenized market cap, the ledger basket |
| `/rwas/{id}?tokens=true&tokenized_market_data=true` | Every token of an asset with its issuer and **its Solana mint**, plus the tokenized aggregate |
| `/rwas/issuers/list`, `/rwas/issuers/{id}` | Issuers and their tokens |
| `/coins/markets` | Each token's price, market cap, volume and logo, in one batched call |
| `/coins/{id}/market_chart` | 90 days of hourly token prices for the Reopen Ledger, the bell-gap chart and the **Liquidation Shield**'s closure history |
| `/onchain/networks/solana/tokens/{address}/pools?include=base_token,quote_token` | **Exit depth and Pool Guard**: every Solana pool of the token with both sides; only pools that pay USDC/SOL count as depth, the rest are classified and flagged |
| `/onchain/pools/megafilter?quote_token_preset=rwa_stock` | **Squeeze Watch**: every Solana pool quoted in a tokenized stock (top 24h volume and newest), each held to CoinGecko's price for that token |
| `/onchain/wallets/{address}/balances?networks=solana` | **Wallet check**: the tokenized stocks a Solana wallet holds, valued in USD |
| `/global` | Market context |

Two inputs come from outside CoinGecko and are labelled that way: the listed share's own price (Yahoo Finance, `external`, never `verified`), and loan positions for the Liquidation Shield (Kamino's public API). CoinGecko data is attributed wherever it is shown, with a link to CoinGecko. Saved live responses with their hashes are in [`evidence/live/`](evidence/live/).

## How Solana is used

- **Exit depth on Solana.** For each token AfterBell reads its Solana mint from `/rwas/{id}`, then the token's Solana pools from CoinGecko onchain data, and sizes your order against the 3 deepest (a router splits an order across them). That is where "Thin at this size" comes from.
- **Solana wallet check** ([`/wallet`](https://afterbell.zen-web.workers.dev/wallet)). Connect Phantom or Solflare, or paste any address. AfterBell reads the wallet's Solana balances through CoinGecko, matches each tokenized stock to the asset it tracks (1,079 Solana tokens indexed), and checks the six largest positions as a sell of the whole position. Read-only: it asks the wallet for its public key and never asks it to sign.
- **Pool Guard.** Each Solana pool's other side is classified as cash (USDC, USDT, SOL…), another tokenized stock, or a meme coin. Only cash pools count as exit depth; meme pairs that are also fresh, thin, churned, pumped, named like the stock or priced off are flagged in every check.
- **Squeeze Watch** ([`/squeeze`](https://afterbell.zen-web.workers.dev/squeeze)). Every Solana pool quoted in a tokenized stock, from CoinGecko's megafilter, held to CoinGecko's price for that token.
- **Liquidation Shield** ([`/shield`](https://afterbell.zen-web.workers.dev/shield)). Reads a wallet's loans in Kamino's two xStocks markets on Solana, values each deposit, and grades the loan's buffer against every closure in the Reopen Ledger: the worse of the share's reopen gap and the token's lowest closed-market price on CoinGecko.
- **Solana first everywhere.** The Reopen Ledger grades Solana-deployed tokens first, and the bell-gap chart follows the largest Solana token.

## What was built from 1 Dec 2026

AfterBell is an existing project. Its pre-trade check (session clock, share reference, issuer door registry, verdict logic) was first built for an earlier, separate hackathon on another data provider. **For Long Tail, built from 12 Dec 2026:**

- **Liquidation Shield (new):** `/shield`, `/api/shield`, the `liquidation_shield` MCP tool, a Kamino xStocks loan reader (`src/lib/api/kamino.ts`) and the pure grading (`src/lib/shield.ts`, tested), plus each token's closed-market low in the Reopen Ledger.
- **Pool Guard and Squeeze Watch (new):** cash-only exit depth and pool flags in every check (`src/lib/pool-guard.ts`, tested), `/squeeze`, `/api/squeeze` and the `squeeze_watch` MCP tool.
- **Verify in your browser:** every receipt can recompute its SHA-256 with Web Crypto in the viewer's browser.
- **The Reopen Ledger as a dataset:** `/api/ledger?format=csv`, with the method on the ledger page.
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
npm test          # 66 unit tests, no network
npm run lint      # eslint + tsc
npm run verify    # checks the LIVE site and recomputes receipt hashes with its own code (21 checks, no key needed)
npm run evidence  # re-captures live CoinGecko responses into evidence/live/ (needs the key)
npm run coverage  # rebuilds the tokenized-asset and Solana token index (needs the key)
npm run deploy    # Cloudflare Workers (OpenNext); set the key with `npx wrangler secret put COIN_GECKO_API_KEY`
```

Stack: Next.js 16 on Cloudflare Workers (OpenNext), Workers KV for snapshots, a weekday cron at 14:45 UTC that regrades the ledger after the US open.

## For AI agents

- `GET /api/check?rwa_id=tesla&side=sell&size=25000`: the verdict, evidence rows and receipts as JSON.
- `GET /api/wallet?address=<solana address>`: every tokenized stock in a wallet, checked.
- `GET /api/shield?address=<solana address>`: its Kamino xStocks loans, graded against every closure.
- `GET /api/squeeze`: Solana meme/stock pools, flagged.
- [`/llms.txt`](https://afterbell.zen-web.workers.dev/llms.txt), [`/openapi.json`](https://afterbell.zen-web.workers.dev/openapi.json), and an MCP server with seven tools (`pre_trade_check`, `wallet_check`, `liquidation_shield`, `squeeze_watch`, `market_session`, `door_status`, `reopen_grade`):

```bash
claude mcp add afterbell -e AFTERBELL_URL=https://afterbell.zen-web.workers.dev -- node mcp/server.mjs
```

The CoinGecko key stays on AfterBell's server; agents only call the public API.

## Honest limits

- The listed-share price comes from outside CoinGecko and is labelled so.
- Price impact is a constant-product estimate across the three deepest pools. On concentrated-liquidity pools it can be off either way, so the verdict says "Thin at this size", not "can't exit".
- Issuer doors cover five issuers (checked 17 Nov 2026). The ledger grades the six largest tokenized stocks plus Tesla.
- The wallet check runs the full check on the six largest positions; the rest are listed with their value.
- The Liquidation Shield reads Kamino's two xStocks markets only. It uses one blended liquidation threshold per loan, holds non-stock collateral and the debt flat, and assumes the stock collateral moves together. It grades history; it doesn't forecast the next gap.
- Squeeze Watch scans 60 pools per refresh (top 24h volume and newest). A flag says a pool is risky, not that anyone is manipulating it.
- Not investment advice. AfterBell never places trades.

## License

MIT. Data by [CoinGecko](https://www.coingecko.com/en/api?utm_source=afterbell&utm_medium=referral).
