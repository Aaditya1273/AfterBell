import coverage from "@/data/coverage.json";

export interface IndexedToken {
  coinId: string;
  symbol: string;
  rwaId: string;
  asset: string;
  name: string;
  issuer: string | null;
  solana: string | null;
}

const ALL: IndexedToken[] = coverage.assets.flatMap((a) =>
  a.tokens.map((t) => ({ coinId: t.id, symbol: t.symbol, rwaId: a.rwaId, asset: a.symbol, name: a.name, issuer: t.issuer, solana: "solana" in t ? (t.solana as string) : null }))
);

/** CoinGecko coin ID of a tokenized-stock token → its asset, from the dated coverage snapshot. */
export const BY_COIN = new Map(ALL.map((t) => [t.coinId, t] as const));
/** Solana mint of a tokenized-stock token → its asset. */
export const BY_MINT = new Map(ALL.flatMap((t) => (t.solana ? [[t.solana, t] as const] : [])));
export const isStockMint = (mint: string) => BY_MINT.has(mint);
/** Listed tickers and one-word names of the tokenized stocks (TSLA, NVIDIA…), for spotting look-alike meme tokens. */
const TICKERS = new Set(
  coverage.assets
    .filter((a) => a.assetType === "stock" || a.assetType === "etf")
    .flatMap((a) => [a.symbol.toUpperCase(), ...(/^[A-Za-z]{4,}$/.test(a.name) ? [a.name.toUpperCase()] : [])])
);
export const KNOWN = { isStock: isStockMint, isTicker: (s: string) => TICKERS.has(s) };
