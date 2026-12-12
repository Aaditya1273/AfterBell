import "server-only";
import coverage from "@/data/coverage.json";
import { marketSession, type MarketSession } from "@/lib/session";
import type { VerdictCode } from "@/lib/verdict";
import { CgError, cgGet } from "./coingecko";
import type { CgWalletBalances } from "./cg-types";
import { checkTrade } from "./check";

export const WALLET_BALANCES = (address: string) => `/onchain/wallets/${address}/balances`;
/** Base58, 32–44 characters: a Solana public key. */
export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
/** ponytail: full checks for the largest holdings only (about 4 upstream calls each; Workers allow 50 per request). */
const CHECKED = 6;

/** CoinGecko coin ID of a tokenized-stock token → its asset, from the dated coverage snapshot. */
const INDEX = new Map(coverage.assets.flatMap((a) => a.tokens.map((t) => [t.id, { rwaId: a.rwaId, asset: a.symbol, name: a.name, issuer: t.issuer }] as const)));

export interface WalletHolding {
  coinId: string;
  symbol: string;
  rwaId: string;
  asset: string;
  assetName: string;
  issuer: string | null;
  balance: number | null;
  priceUsd: number | null;
  valueUsd: number | null;
  /** The sell-side AfterBell verdict for the whole holding, right now. Null for holdings past the checked few. */
  check: { code: VerdictCode; label: string; reason: string; premium: number | null; impact: number | null; door: string | null } | null;
}

export interface WalletCheck {
  address: string;
  network: "solana";
  session: MarketSession;
  walletValueUsd: number | null;
  tokenized: { valueUsd: number; holdings: number; assets: number; issuers: number };
  holdings: WalletHolding[];
  /** How many holdings got a full check (the largest by value). */
  checked: number;
  /** When CoinGecko read the wallet. The response itself is never re-served: balances are personal. */
  retrievedAt: string;
  generatedAt: string;
}

const num = (v: unknown) => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
};

/**
 * Every tokenized stock, ETF or metal a Solana wallet holds (CoinGecko onchain wallet balances),
 * each matched to its asset, and the largest few checked as a sell of the whole position right now.
 */
export async function walletCheck(address: string, now?: Date): Promise<WalletCheck> {
  if (!SOLANA_ADDRESS.test(address)) throw new CgError("bad_request", "Not a Solana address", WALLET_BALANCES("{address}"));
  const r = await cgGet<CgWalletBalances>(WALLET_BALANCES(address), { networks: "solana", per_page: "100", value_usd_min: "1" }, { revalidate: 60 });
  const attrs = r.data.data?.attributes;
  const held = (attrs?.balances ?? [])
    .flatMap((b): WalletHolding[] => {
      const hit = b.coingecko_coin_id ? INDEX.get(b.coingecko_coin_id) : undefined;
      if (!hit || !b.coingecko_coin_id) return [];
      return [
        {
          coinId: b.coingecko_coin_id,
          symbol: b.symbol ?? b.coingecko_coin_id,
          rwaId: hit.rwaId,
          asset: hit.asset,
          assetName: hit.name,
          issuer: hit.issuer,
          balance: num(b.balance),
          priceUsd: num(b.price_usd),
          valueUsd: num(b.value_usd),
          check: null,
        },
      ];
    })
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));

  const top = held.slice(0, CHECKED);
  const checks = await Promise.allSettled(
    top.map((h) => checkTrade({ rwaId: h.rwaId, coinId: h.coinId, side: "sell", sizeUsd: Math.round(Math.min(Math.max(h.valueUsd ?? 1000, 1), 10_000_000)), now }))
  );
  checks.forEach((c, i) => {
    if (c.status !== "fulfilled") return;
    const v = c.value.verdict;
    top[i].check = { code: v.code, label: v.label, reason: v.reason, premium: v.premium, impact: v.impact, door: c.value.door ? `${c.value.door.issuer}: ${c.value.door.sec}` : null };
  });

  const value = held.reduce((n, h) => n + (h.valueUsd ?? 0), 0);
  return {
    address,
    network: "solana",
    session: marketSession(now),
    walletValueUsd: num(attrs?.total_value_usd),
    tokenized: {
      valueUsd: value,
      holdings: held.length,
      assets: new Set(held.map((h) => h.rwaId)).size,
      issuers: new Set(held.map((h) => h.issuer).filter(Boolean)).size,
    },
    holdings: held,
    checked: top.filter((h) => h.check).length,
    retrievedAt: r.meta.retrievedAt,
    generatedAt: new Date().toISOString(),
  };
}
