import "server-only";
import type { EvidenceReceipt } from "@/lib/types";
import { formatMoney } from "@/lib/format";
import { isCurrency } from "@/lib/currency";
import { CgError } from "./coingecko";
import { ID } from "./rwa";
import { getDailyPulse } from "./global";
import { getPassport, searchRwa } from "./rwa";

export const VERIFY_QUERIES = ["rwa-identity", "rwa-quote", "btc-dominance"] as const;
export type VerifyQuery = (typeof VERIFY_QUERIES)[number];

/** The public JSON shape of /api/verify, shared with the landing page example. */
export function toVerifyJson(query: VerifyQuery, answer: string, receipt: EvidenceReceipt) {
  return {
    query,
    answer,
    value: receipt.value,
    source: receipt.source,
    endpoint: receipt.endpoint,
    params: receipt.params,
    field: receipt.field,
    identifier: receipt.identifier ?? null,
    retrievedAt: receipt.retrievedAt,
    sourceTimestamp: receipt.sourceTimestamp ?? null,
    responseHash: receipt.responseHash,
    creditCount: receipt.creditCount ?? null,
    verificationStatus: receipt.verificationStatus,
    mode: receipt.mode,
  };
}

export interface VerifyAnswer {
  query: VerifyQuery;
  answer: string;
  receipt: EvidenceReceipt;
}

async function resolveRwaId(params: URLSearchParams): Promise<string> {
  const raw = params.get("rwa_id");
  if (raw) {
    if (!ID.test(raw)) throw new CgError("bad_request", "rwa_id must be a CoinGecko RWA ID such as tesla", "/api/verify");
    return raw;
  }
  const symbol = params.get("symbol");
  if (!symbol) throw new CgError("bad_request", "Pass rwa_id or symbol", "/api/verify");
  const { results } = await searchRwa(symbol);
  const hit = results.find((r) => r.symbol.toUpperCase() === symbol.toUpperCase()) ?? results[0];
  if (!hit) throw new CgError("not_found", `No RWA found for symbol ${symbol}`, "/rwas/list");
  return hit.rwaId;
}

/** Answer one structured verification query from the AfterBell evidence layer. */
export async function verify(query: VerifyQuery, params: URLSearchParams): Promise<VerifyAnswer> {
  const currency = params.get("convert")?.toLowerCase() ?? "usd";
  const cur = isCurrency(currency) ? currency : "usd";

  if (query === "rwa-identity" || query === "rwa-quote") {
    const rwaId = await resolveRwaId(params);
    const p = await getPassport(rwaId);
    if (query === "rwa-identity") {
      return {
        query,
        answer: `${p.profile.name} (${p.profile.symbol}) resolves to RWA ID ${p.profile.rwaId}, asset type ${p.profile.assetType}, with ${p.tokens.length} tracked token representation(s).`,
        receipt: p.identityReceipt,
      };
    }
    if (!p.aggregate) throw new CgError("not_found", "No tokenized quote returned for this asset", "/rwas/{id}");
    const r = p.aggregate.receipts.averageTokenizedPrice;
    return {
      query,
      answer: `Average tokenized price of ${p.profile.symbol}: ${formatMoney(p.aggregate.averageTokenizedPrice, p.currency)} (aggregate across tracked tokens).`,
      receipt: r,
    };
  }

  const pulse = await getDailyPulse(cur);
  if (query === "btc-dominance" && pulse.global?.btcDominance != null) {
    return { query, answer: `BTC dominance: ${pulse.global.btcDominance.toFixed(2)}%.`, receipt: pulse.global.receipts.btcDominance };
  }
  throw new CgError("unavailable", pulse.errors.join("; ") || "Value not returned by CoinGecko", "/api/verify");
}
