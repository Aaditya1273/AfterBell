import "server-only";
import { makeReceipt } from "@/lib/receipt";
import type { DailyPulse } from "@/lib/types";
import { cgGet, describeCgError } from "./coingecko";
import type { CgGlobal } from "./cg-types";

export const GLOBAL = { metrics: "/global" } as const;

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Market context from CoinGecko /global. A failure never blanks the page: it becomes an error line. */
export async function getDailyPulse(currency: string): Promise<DailyPulse> {
  const cur = currency.toLowerCase();
  const out: DailyPulse = { generatedAt: new Date().toISOString(), fearGreed: null, altcoinSeason: null, global: null, errors: [] };
  try {
    const r = await cgGet<CgGlobal>(GLOBAL.metrics, {}, { revalidate: 300 });
    const d = r.data.data ?? {};
    const c = d.total_market_cap?.[cur] != null ? cur : "usd";
    const ts = typeof d.updated_at === "number" ? new Date(d.updated_at * 1000).toISOString() : undefined;
    const rc = (label: string, field: string, value: unknown) => makeReceipt(r.meta, { label, field, value, sourceTimestamp: ts });
    out.global = {
      totalMarketCap: num(d.total_market_cap?.[c]),
      totalVolume24h: num(d.total_volume?.[c]),
      marketCapChange24h: num(d.market_cap_change_percentage_24h_usd),
      btcDominance: num(d.market_cap_percentage?.btc),
      ethDominance: num(d.market_cap_percentage?.eth),
      receipts: {
        totalMarketCap: rc("Total crypto market cap", `data.total_market_cap.${c}`, d.total_market_cap?.[c]),
        totalVolume24h: rc("Total 24h volume", `data.total_volume.${c}`, d.total_volume?.[c]),
        btcDominance: rc("BTC dominance", "data.market_cap_percentage.btc", d.market_cap_percentage?.btc),
        ethDominance: rc("ETH dominance", "data.market_cap_percentage.eth", d.market_cap_percentage?.eth),
      },
    };
  } catch (e) {
    out.errors.push(`Global market data: ${describeCgError(e).title}`);
  }
  return out;
}
