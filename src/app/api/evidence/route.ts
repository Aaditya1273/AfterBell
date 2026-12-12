import { NextResponse, type NextRequest } from "next/server";
import { cgGet } from "@/lib/api/coingecko";
import { badRequest, jsonError } from "@/lib/api/http";
import { endpointTemplate } from "@/lib/endpoints";
import { canonicalJson, responseHash } from "@/lib/receipt";
import { findEvidence } from "@/lib/api/snapshot";

// Wallet balances are personal: never re-fetched or replayed by this public endpoint.
const PRIVATE = new Set(["/onchain/wallets/{address}/balances"]);

/**
 * GET /api/evidence?endpoint=/rwas/tesla&params=tokens%3Dtrue%26tokenized_market_data%3Dtrue&hash=…
 *
 * Returns the exact CoinGecko response behind a receipt so anyone can recompute its
 * fingerprint: sha256(canonicalJson(response)), keys sorted recursively.
 * Served from the evidence store or the same data-cache entry the page used. Once that
 * entry refreshes, CoinGecko's newer response has a new hash, and `matches` says so.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const endpoint = sp.get("endpoint") ?? "";
  const rawParams = sp.get("params") ?? "";
  const template = endpointTemplate(endpoint);
  if (!template || PRIVATE.has(template)) return badRequest("endpoint must be one AfterBell uses (see /developers)");
  if (rawParams.length > 1024) return badRequest("params too long");
  const params = Object.fromEntries(new URLSearchParams(rawParams));
  const expected = sp.get("hash");
  // The exact response a receipt was cut from, kept by hash when it was served.
  const stored = expected ? await findEvidence(expected) : null;
  if (stored) {
    return NextResponse.json({
      endpoint,
      params,
      servedFrom: "evidence store (the response this receipt was cut from)",
      responseHash: responseHash(stored),
      matches: responseHash(stored) === expected,
      howToVerify: "sha256 of the canonical JSON of `response` (object keys sorted recursively, undefined dropped). Byte length below.",
      canonicalBytes: Buffer.byteLength(canonicalJson(stored)),
      response: stored,
    });
  }
  try {
    // A long revalidate makes this read the existing cache entry rather than force a refetch.
    const r = await cgGet<unknown>(endpoint, params, { revalidate: 86_400 });
    return NextResponse.json({
      endpoint,
      params,
      retrievedAt: r.meta.retrievedAt,
      responseHash: r.meta.responseHash,
      matches: expected ? expected === r.meta.responseHash : null,
      howToVerify: "sha256 of the canonical JSON of `response` (object keys sorted recursively, undefined dropped). Byte length below.",
      canonicalBytes: Buffer.byteLength(canonicalJson(r.data)),
      response: r.data,
    });
  } catch (err) {
    return jsonError(err);
  }
}
