/**
 * The public AfterBell API, described once. llms.txt, llms-full.txt and
 * /openapi.json are all generated from this list so they can't drift apart.
 */

export interface ApiParam {
  name: string;
  required?: boolean;
  description: string;
  example?: string;
  enum?: string[];
}

export interface ApiRoute {
  path: string;
  operationId: string;
  summary: string;
  description: string;
  params: ApiParam[];
  example: string;
}

export const API: ApiRoute[] = [
  {
    path: "/api/wallet",
    operationId: "walletCheck",
    summary: "Every tokenized stock a Solana wallet holds, checked",
    description:
      "Reads a Solana wallet's balances through CoinGecko onchain wallet data, matches each tokenized stock, ETF or metal to the asset it tracks, and runs the AfterBell sell check on the largest positions at their full size. Read-only: nothing is signed.",
    params: [{ name: "address", required: true, description: "Solana wallet address (base58).", example: "7ANWqbfHRqRr4Y7KgZguXJXoPk3HFoWLqq6ET8e9HRmb" }],
    example: "/api/wallet?address=7ANWqbfHRqRr4Y7KgZguXJXoPk3HFoWLqq6ET8e9HRmb",
  },
  {
    path: "/api/shield",
    operationId: "liquidationShield",
    summary: "Liquidation Shield: would a loan against tokenized stocks survive the next US market closure?",
    description:
      "With address: every loan the Solana wallet has in Kamino's xStocks lending markets (Kamino API, outside CoinGecko). With coin_id, collateral, debt and liq_ltv: a what-if loan. Each loan gets its buffer (how far the stock collateral can fall before liquidation), the liquidation price per position, every closure of the last 90 days it would not have survived (worse of the share's reopen gap and the token's closed-market low, CoinGecko hourly prices), and the repayment that survives the worst one with a 1.5× margin. status: liquidatable, gap_risk, thin_buffer, covered, no_history.",
    params: [
      { name: "address", description: "Solana wallet address (base58). Reads its Kamino xStocks loans.", example: "54JMujhRfdfFq7ixFu6S4LTcThihaxoz6yPzWF8MgJ4Y" },
      { name: "coin_id", description: "What-if: collateral token by CoinGecko coin ID.", example: "tesla-xstock" },
      { name: "collateral", description: "What-if: collateral value in USD.", example: "10000" },
      { name: "debt", description: "What-if: borrowed USD.", example: "6500" },
      { name: "liq_ltv", description: "What-if: liquidation LTV as a fraction. Default 0.75.", example: "0.75" },
    ],
    example: "/api/shield?address=54JMujhRfdfFq7ixFu6S4LTcThihaxoz6yPzWF8MgJ4Y",
  },
  {
    path: "/api/squeeze",
    operationId: "squeezeWatch",
    summary: "Squeeze Watch: meme coins paired against tokenized stocks on Solana",
    description:
      "Every Solana pool that pairs a meme coin with a tokenized stock (CoinGecko megafilter, quote_token_preset=rwa_stock), held to CoinGecko's price for that stock token. Flags: meme_pair, lookalike (meme named like the stock), fresh (<72h), thin (<$10k), off_price (>3% from CoinGecko), churn (24h volume >20× reserve), pumped (>100% in 24h). trap = meme pair plus any other flag.",
    params: [],
    example: "/api/squeeze",
  },
  {
    path: "/api/check",
    operationId: "preTradeCheck",
    summary: "Pre-trade check for one tokenized stock",
    description:
      "AfterBell verdict for buying or selling a USD amount of a token right now: FAIR_NOW, WAIT_FOR_THE_BELL, SWITCH_WRAPPER, CANT_EXIT_AT_SIZE, NOT_WHAT_THE_NAME_SAYS, OFF_FAIR_NOW or NO_PRICE, with evidence rows, data receipts, the issuer's door (legal form, redemption, eligibility) and Pool Guard over the token's Solana pools (exit depth counts only pools that pay USDC/SOL; meme-paired, fresh, thin and off-price pools are flagged).",
    params: [
      { name: "rwa_id", required: true, description: "CoinGecko RWA ID of the underlying asset, e.g. tesla.", example: "tesla" },
      { name: "side", description: "buy or sell. Default buy.", enum: ["buy", "sell"], example: "buy" },
      { name: "size", description: "Order size in USD. Default 1000.", example: "1000" },
      { name: "coin_id", description: "A specific token by CoinGecko coin ID; default is the largest priced one.", example: "tesla-xstock" },
      { name: "region", description: "Holder's region for the door check.", enum: ["US", "CA", "UK", "EU", "CH", "AU", "SG", "OTHER"], example: "SG" },
    ],
    example: "/api/check?rwa_id=tesla&side=buy&size=1000",
  },
  {
    path: "/api/ledger",
    operationId: "reopenLedger",
    summary: "Reopen Ledger: closed-market prices graded against the next open",
    description:
      "Without rwa_id: the headline basket for the top-ranked stock RWAs (median miss vs the next open, share of windows that beat the last close, issuer ranking). With rwa_id: every graded window for that asset's tokens. Rebuilt after each US open.",
    params: [
      { name: "rwa_id", description: "Optional CoinGecko RWA ID for one asset.", example: "tesla" },
      { name: "format", description: "csv for every graded window as a CSV dataset (one row per token per closure).", enum: ["csv"], example: "csv" },
    ],
    example: "/api/ledger",
  },
  {
    path: "/api/bell-gap",
    operationId: "bellGap",
    summary: "Last completed US market closure for one asset, hour by hour",
    description: "Token path (CoinGecko DEX candles) against the listed share, the last close, the reopen, and the closed-market premium in bps.",
    params: [{ name: "rwa_id", required: true, description: "CoinGecko RWA ID.", example: "tesla" }],
    example: "/api/bell-gap?rwa_id=tesla",
  },
  {
    path: "/api/session",
    operationId: "marketSession",
    summary: "Is the US market open right now?",
    description: "Session state (regular, pre, after, overnight, weekend, holiday), next open and last close, from the NYSE calendar.",
    params: [],
    example: "/api/session",
  },
  {
    path: "/api/doors",
    operationId: "issuerDoors",
    summary: "Issuer door registry",
    description: "How each tokenized-stock issuer lets holders mint and redeem, what the token legally is (SEC custodial vs synthetic), minimums and who is excluded. Sourced to issuer documents and dated.",
    params: [
      { name: "issuer", description: "Issuer name, e.g. Ondo, xStocks, Backed, Robinhood, Dinari.", example: "Ondo" },
      { name: "region", description: "Holder's region.", enum: ["US", "CA", "UK", "EU", "CH", "AU", "SG", "OTHER"], example: "UK" },
    ],
    example: "/api/doors?issuer=Ondo&region=UK",
  },
  {
    path: "/api/rwa/map",
    operationId: "resolveAsset",
    summary: "Resolve a ticker or name to CoinGecko RWA identities",
    description: "Search CoinGecko's RWA list by ticker or name.",
    params: [{ name: "q", required: true, description: "Ticker or name.", example: "TSLA" }],
    example: "/api/rwa/map?q=TSLA",
  },
  {
    path: "/api/rwa/passport",
    operationId: "passport",
    summary: "Everything about one RWA",
    description: "Identity, tokens with issuers and chains, tokenized aggregate, listed-share reference and receipts.",
    params: [{ name: "rwa_id", required: true, description: "CoinGecko RWA ID.", example: "tesla" }],
    example: "/api/rwa/passport?rwa_id=tesla",
  },
  {
    path: "/api/verify",
    operationId: "verify",
    summary: "Answer one question with its receipt",
    description: "Structured verification for agents: rwa-identity, rwa-quote, btc-dominance.",
    params: [
      { name: "q", required: true, description: "Question id.", enum: ["rwa-identity", "rwa-quote", "btc-dominance"], example: "rwa-quote" },
      { name: "symbol", description: "Ticker for rwa-* questions.", example: "TSLA" },
    ],
    example: "/api/verify?q=rwa-quote&symbol=TSLA",
  },
  {
    path: "/api/evidence",
    operationId: "evidence",
    summary: "The exact CoinGecko response behind a receipt",
    description: "Returns the exact CoinGecko response a receipt hashed, so anyone can recompute sha256 of its canonical JSON (keys sorted recursively). `matches` tells you whether the hash you passed reproduces.",
    params: [
      { name: "endpoint", required: true, description: "A CoinGecko endpoint AfterBell uses (wallet balances are never re-served).", example: "/rwas/tesla" },
      { name: "params", description: "URL-encoded query string of the original call.", example: "tokens=true&tokenized_market_data=true" },
      { name: "hash", description: "The receipt's responseHash to compare.", example: "" },
    ],
    example: "/api/evidence?endpoint=/rwas/tesla&params=tokens%3Dtrue%26tokenized_market_data%3Dtrue",
  },
  {
    path: "/api/health",
    operationId: "health",
    summary: "Are the precomputed snapshots fresh?",
    description: "200 when the ledger and bell-gap snapshots were built after the most recent scheduled run, 503 otherwise.",
    params: [],
    example: "/api/health",
  },
];

export const MCP_TOOLS = [
  ["pre_trade_check", "The AfterBell verdict for a token, side and size, with evidence and receipts."],
  ["wallet_check", "Every tokenized stock a Solana wallet holds, each checked as a sell of the whole position."],
  ["liquidation_shield", "Whether a Kamino loan against tokenized stocks survives the next market closure, and what to repay."],
  ["squeeze_watch", "Solana pools pairing meme coins with tokenized stocks, flagged where a squeeze can fake the price."],
  ["market_session", "Whether the US market is open, and when it next opens."],
  ["door_status", "An issuer's mint/redeem terms, legal form and eligibility for a region."],
  ["reopen_grade", "How well each token's closed-market price predicted the next open."],
] as const;
