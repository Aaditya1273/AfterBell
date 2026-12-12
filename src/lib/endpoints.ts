/** The CoinGecko Pro API endpoints AfterBell calls, with where each one is used. Paths use {placeholders}. */
export const ENDPOINTS_USED = [
  { path: "/rwas/list", name: "RWA List", use: "Search: every RWA (stocks, ETFs, commodities) by name and symbol" },
  { path: "/rwas/markets", name: "RWA List with Market Data", use: "All-RWAs page, ranking by tokenized market cap, the ledger basket, saved assets" },
  { path: "/rwas/{id}", name: "RWA Data by ID", use: "Passport: every token, its issuer and contract per chain (Solana first), the tokenized aggregate" },
  { path: "/rwas/issuers/list", name: "RWA Issuers List", use: "Issuers page" },
  { path: "/rwas/issuers/{id}", name: "RWA Issuer Data by ID", use: "Issuer page: its tokens and contracts" },
  { path: "/coins/markets", name: "Coins List with Market Data", use: "Each token's price, market cap, volume and logo, in one batched call" },
  { path: "/coins/{id}/market_chart", name: "Coin Historical Chart", use: "Reopen Ledger and bell gap: each token's hourly price for 90 days" },
  { path: "/onchain/networks/{network}/tokens/{address}/pools", name: "Top Pools by Token Address", use: "Exit check and Pool Guard: every Solana pool of the token with both sides (include=base_token,quote_token); only pools that pay USDC/SOL count as exit depth" },
  { path: "/onchain/pools/megafilter", name: "Pools Megafilter", use: "Squeeze Watch: every Solana pool quoted in a tokenized stock (quote_token_preset=rwa_stock), top volume and newest" },
  { path: "/onchain/wallets/{address}/balances", name: "Token Balances by Wallet Address", use: "Wallet check: the tokenized stocks a Solana wallet holds, valued in USD" },
  { path: "/global", name: "Crypto Global Market Data", use: "Market context and /api/verify btc-dominance" },
] as const;

/** Concrete path → its documented template, so /api/evidence can allow-list it. */
export function endpointTemplate(path: string): string | null {
  for (const e of ENDPOINTS_USED) {
    const re = new RegExp(`^${e.path.replace(/\{[a-z]+\}/g, "[A-Za-z0-9_-]{1,100}")}$`);
    if (re.test(path)) return e.path;
  }
  return null;
}
