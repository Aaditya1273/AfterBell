# Long Tail submission kit

Paste-ready answers for the Superteam Earn form (Trading & Financial Markets track). Figures are the snapshot of 12 Dec 2026, 07:29 UTC.

**Public GitHub repository:** https://github.com/Aaditya1273/AfterBell

**Demo video (up to 3 minutes):** (paste the YouTube link)

**Live app:** https://afterbell.zen-web.workers.dev

## Project name and one-line pitch

AfterBell: the safety check for tokenized stocks on Solana. It tells you whether the price is real and whether you can get out at your size, whether your Kamino loan would survive the weekend, and whether a pool is a meme-coin trap.

## What role does CoinGecko API play in your project?

CoinGecko is the data behind every verdict. `/rwas/{id}` gives each tokenized stock's tokens, issuers and Solana mints. `/coins/markets` prices them. `/onchain/networks/solana/tokens/{address}/pools` gives the depth of the Solana pools an order would trade into. `/coins/{id}/market_chart` gives 90 days of hourly history, which grades every closed-market price against the next open (the Reopen Ledger) and calibrates how far is too far. `/onchain/wallets/{address}/balances` reads a Solana wallet for the wallet check. Pool Guard reads both sides of every Solana pool (`include=base_token,quote_token`), so only pools that pay cash count as exit depth. `/onchain/pools/megafilter` with `quote_token_preset=rwa_stock` powers Squeeze Watch, which finds every Solana pool pairing a meme coin with a tokenized stock. The same hourly history grades every Kamino loan in the Liquidation Shield. Every number carries a receipt with its CoinGecko endpoint, field and a SHA-256 of the response, which anyone can recompute.

## How does your project use Solana?

Exit depth is measured on Solana. For each token AfterBell takes its Solana mint from CoinGecko and sizes the order against the 3 deepest Solana pools (Raydium, Orca, Meteora). A user can also connect a Solana wallet (Phantom or Solflare, read-only, nothing signed) or paste any address: AfterBell finds every tokenized stock in it (1,079 Solana tokens indexed) and checks the largest positions as a sell of the whole position. For example, a public wallet with about $10.5M of tokenized stocks couldn't sell its $1.7M NVDAx into Solana pools without moving them about 52%.

Liquidation Shield reads a wallet's loans in Kamino's xStocks markets on Solana and grades each buffer against every US market closure of the last 90 days. A real TSLAx loan with a 6.9% buffer would have been liquidated by Tesla's −9.7% reopen on 7 Dec; AfterBell prices the fix at about $1,000 repaid.

Pool Guard classifies every Solana pool's other side, so meme-coin pools never count as an exit; 9 of TSLAx's 20 pools are meme pairs. Squeeze Watch flags 42 of 60 meme/stock pools on Solana as high-risk.

## Team members' X handles

(fill in)

## Any feedback on building with CoinGecko API?

The RWA endpoints map one-to-one onto the problem: one `/rwas/{id}` call goes from "Tesla" to the TSLAx mint on Solana, and wallet balances link holdings straight to coin IDs. The biggest gap: a coin or wallet holding has no `rwa_id`, so matching a held token to the stock it tracks needed an index built from one `/rwas/{id}` call per tokenized asset (1,059 calls). An `rwa_id` on `/coins/{id}` would remove that. Full notes: https://github.com/Aaditya1273/AfterBell/blob/main/FEEDBACK.md

---

## X post (build in public; tag @coingecko_api and @superteam)

> A $12.4k loan against Tesla's token on Solana. Buffer: 6.9%.
>
> Last weekend Tesla reopened 9.7% lower.
>
> AfterBell found it, and the $1,000 that would have saved it. Plus every meme coin pool faking a stock price.
>
> Built on @coingecko_api for @superteam's Long Tail.

## Demo video (≤ 3:00) outline

| Time | What's on screen | Line |
|---|---|---|
| 0:00 | Friday 4 PM, the market closes; TSLAx keeps trading | "The stock market closes. The token doesn't." |
| 0:12 | The Tesla weekend: $410 → $370.81 | "Last weekend Tesla reopened 9.7% lower." |
| 0:25 | /shield → Try a public borrower; the red bar | "This is a real loan against Tesla's token on Solana. Buffer: 6.9%. That weekend would have liquidated it." |
| 0:55 | Repay line | "AfterBell grades every closure and prices the fix: repay about $1,000." |
| 1:10 | /squeeze: NVIDIA / NVDAx, churned pools | "Anyone can pair a meme coin with a stock. In August one printed HIMS at 4× its price. Here are Solana's, live." |
| 1:35 | Tesla, sell $25,000: Pool guard row | "So exit depth counts only pools that pay cash. 9 of TSLAx's 20 pools don't." |
| 1:55 | /wallet → Try a public wallet | "Connect a Solana wallet: every tokenized stock you hold, checked, and its loans." |
| 2:20 | Receipt chip → Verify in your browser | "Every number has a CoinGecko receipt. Your browser recomputes the hash." |
| 2:40 | Coverage wall, CoinGecko attribution | "1,059 tokenized assets, 1,079 tokens on Solana, built on CoinGecko." |
| 2:55 | End card | "Ask AfterBell before the bell." |
