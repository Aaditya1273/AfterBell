# Building with the CoinGecko API

Notes from porting AfterBell onto the CoinGecko Pro API (Analyst plan) on 12 Dec 2026. Only what we actually ran into.

## What made the product possible

- **The RWA endpoints map one-to-one onto the problem.** `/rwas/{id}?tokens=true` returns every token of an asset with its issuer and its contract on every chain, including the Solana mint. That single call is the bridge from "Tesla" to "the TSLAx pools on Solana".
- **Onchain pools by token address.** `/onchain/networks/solana/tokens/{address}/pools` gives liquidity and 24h volume per pool with the DEX ID (`raydium-clmm`, `meteora`…). That is the whole exit-depth check.
- **Wallet balances with `coingecko_coin_id`.** `/onchain/wallets/{address}/balances?networks=solana` links each holding straight to a CoinGecko coin ID, so a wallet's tokenized stocks can be matched to their assets without a token-list scrape.
- **Hourly history for 90 days** from `/coins/{id}/market_chart` is enough to grade every weekend and overnight window against the next open.
- **The Pro/Demo error is helpful.** Calling the Demo root with a Pro key returns error 10010 telling you to change the root URL.

## Where it got in the way

1. **No reverse link from a token to its RWA.** A coin (or a wallet holding) carries no `rwa_id`, so matching a held token to the stock it tracks needed an index built from one `/rwas/{id}` call per tokenized asset (1,059 calls, see `scripts/build-coverage.mjs`). An `rwa_id` on `/coins/{id}`, or a token filter on `/rwas/markets`, would remove it.
2. **`/rwas/markets` has no rank field.** Ranking is by order of `market_cap_desc`, so "rank" changes meaning with any filter.
3. **Onchain simple price can be null for a listed token.** `/onchain/simple/networks/solana/token_price/{addresses}` returned null for Ondo's TSLAon Solana mint while `/coins/markets` priced the same token. We price tokens from `/coins/markets` only.
4. **No per-token unit or share multiplier** on RWA tokens. Some wrappers price as N shares or per gram; AfterBell detects the unit from the price ratio to the share and flags it.
5. **The attribution guide** (brand.coingecko.com) sits behind a bot challenge, so coding agents can't read it. A plain-text copy in the docs would help.

## Small things that would help

- `last_updated` per token in the RWA token list, to flag a frozen token feed without a second call.
- A documented list of onchain network IDs next to the asset-platform IDs (`binance-smart-chain` ↔ `bsc`, `arbitrum-one` ↔ `arbitrum`).
