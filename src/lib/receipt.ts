import { createHash } from "node:crypto";
import type { EvidenceReceipt, ResponseMeta } from "./types";
import { canonicalJson } from "./canonical";

export { canonicalJson };

/** SHA-256 response integrity fingerprint of a JSON payload. */
export function responseHash(payload: unknown): string {
  return createHash("sha256").update(canonicalJson(payload)).digest("hex");
}

type ReceiptValue = EvidenceReceipt["value"];

function toReceiptValue(v: unknown): ReceiptValue {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string" || typeof v === "boolean") return v;
  return JSON.stringify(v);
}

/**
 * Build a receipt for one value extracted from one CoinGecko response.
 * A missing value yields status "unavailable" — never a fabricated number.
 */
export function makeReceipt(
  meta: ResponseMeta,
  opts: {
    label: string;
    field?: string;
    value: unknown;
    rwaId?: string;
    identifier?: { type: string; value: string };
    sourceTimestamp?: string | null;
  }
): EvidenceReceipt {
  const value = toReceiptValue(opts.value);
  const status: EvidenceReceipt["verificationStatus"] =
    value === null ? "unavailable" : meta.mode === "demo" ? "demo" : "verified";
  return {
    source: "CoinGecko",
    endpoint: meta.endpoint,
    params: meta.params,
    identifier: opts.identifier,
    rwaId: opts.rwaId,
    label: opts.label,
    field: opts.field,
    value,
    retrievedAt: meta.retrievedAt,
    sourceTimestamp: opts.sourceTimestamp ?? meta.sourceTimestamp,
    creditCount: meta.creditCount,
    elapsedMs: meta.elapsedMs,
    responseHash: meta.responseHash,
    verificationStatus: status,
    mode: meta.mode,
  };
}
