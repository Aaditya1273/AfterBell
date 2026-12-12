# Long Tail submission kit

Paste-ready answers for the Superteam Earn form (Trading & Financial Markets track). Figures are the snapshot of 12 Dec 2026, 07:29 UTC.

**Public GitHub repository:** https://github.com/Aaditya1273/AfterBell

**Demo video (up to 3 minutes):** (paste the YouTube link)

**Live app:** https://afterbell.zen-web.workers.dev

## Project name and one-line pitch

AfterBell: know if a tokenized stock's price is real before you trade on Solana, and whether you can get out at your size.

## What role does CoinGecko API play in your project?

CoinGecko is the data behind every verdict. `/rwas/{id}` gives each tokenized stock's tokens, issuers and Solana mints. `/coins/markets` prices them. `/onchain/networks/solana/tokens/{address}/pools` gives the depth of the Solana pools an order would trade into. `/coins/{id}/market_chart` gives 90 days of hourly history, which grades every closed-market price against the next open (the Reopen Ledger) and calibrates how far is too far. `/onchain/wallets/{address}/balances` reads a Solana wallet for the wallet check. Every number carries a receipt with its CoinGecko endpoint, field and a SHA-256 of the response, which anyone can recompute.

## How does your project use Solana?

Exit depth is measured on Solana. For each token AfterBell takes its Solana mint from CoinGecko and sizes the order against the 3 deepest Solana pools (Raydium, Orca, Meteora). A user can also connect a Solana wallet (Phantom or Solflare, read-only, nothing signed) or paste any address: AfterBell finds every tokenized stock in it (1,079 Solana tokens indexed) and checks the largest positions as a sell of the whole position. For example, a public wallet with about $10.5M of tokenized stocks couldn't sell its $1.7M NVDAx into Solana pools without moving them about 52%.

## Team members' X handles

(fill in)

## Any feedback on building with CoinGecko API?

The RWA endpoints map one-to-one onto the problem: one `/rwas/{id}` call goes from "Tesla" to the TSLAx mint on Solana, and wallet balances link holdings straight to coin IDs. The biggest gap: a coin or wallet holding has no `rwa_id`, so matching a held token to the stock it tracks needed an index built from one `/rwas/{id}` call per tokenized asset (1,059 calls). An `rwa_id` on `/coins/{id}` would remove that. Full notes: https://github.com/Aaditya1273/AfterBell/blob/main/FEEDBACK.md

---

## X post (build in public; tag @coingecko_api and @superteam)

> Tesla's token traded near $410 all weekend. Monday, Tesla opened at $370.81.
>
> AfterBell checks a tokenized stock on Solana before you trade: is the price real right now, and can you get out at your size?
>
> Built on @coingecko_api for @superteam's Long Tail.

## Demo video (≤ 3:00) outline

| Time | What's on screen | Line |
|---|---|---|
| 0:00 | Friday 4 PM, the market closes; TSLAx keeps trading | "The stock market closes. The token doesn't." |
| 0:15 | The Tesla weekend: $410 → $370.81 | "Weekend buyers paid 10% over Monday's open." |
| 0:35 | AfterBell home: live check | "So we built AfterBell: one check before you trade." |
| 0:50 | Tesla, sell $25,000: Solana pools | "Checked against the share, the clock, and the Solana pools you'd sell into." |
| 1:20 | Receipt chip → CoinGecko response and hash | "Every number comes with a receipt." |
| 1:40 | /wallet → Try a public wallet | "Connect a Solana wallet: every tokenized stock you hold, checked." |
| 2:15 | Reopen Ledger | "After every close we grade those prices at the reopen, so the check learns how far is too far." |
| 2:40 | Coverage wall, CoinGecko attribution | "1,059 tokenized assets, 1,079 tokens on Solana, built on CoinGecko." |
| 2:55 | End card | "Ask AfterBell." |
