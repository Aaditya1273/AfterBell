import "server-only";
import { responseHash } from "@/lib/receipt";
import { stashEvidence } from "./snapshot";
import type { ResponseMeta } from "@/lib/types";

/**
 * The single CoinGecko Pro API client. Server-only: the API key never
 * leaves this module and is never logged.
 */

const DEFAULT_BASE = "https://pro-api.coingecko.com/api/v3";
const TIMEOUT_MS = 8_000;
const MAX_ATTEMPTS = 2;

export type CgErrorKind = "missing_key" | "invalid_key" | "forbidden" | "rate_limited" | "not_found" | "bad_request" | "timeout" | "unavailable" | "malformed";

export class CgError extends Error {
  constructor(
    readonly kind: CgErrorKind,
    message: string,
    readonly endpoint: string,
    readonly httpStatus?: number
  ) {
    super(message);
    this.name = "CgError";
  }
}

const apiKey = () => process.env.COIN_GECKO_API_KEY?.trim() || process.env.COINGECKO_API_KEY?.trim() || "";
export const hasCgKey = (): boolean => Boolean(apiKey());
const baseUrl = () => process.env.COINGECKO_API_BASE_URL?.trim() || DEFAULT_BASE;

export interface CgResult<T> {
  data: T;
  meta: ResponseMeta;
}

function kindForHttp(status: number): CgErrorKind {
  if (status === 401) return "invalid_key";
  if (status === 402 || status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 429) return "rate_limited";
  if (status === 400 || status === 422) return "bad_request";
  return "unavailable";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The record's own update time, when the response carries one, for the receipt. */
function sourceTime(body: unknown): string | undefined {
  const b = body as { last_updated?: string; updated_at?: string; tokenized_market_data?: { last_updated?: string } } | null;
  return b?.tokenized_market_data?.last_updated ?? b?.last_updated ?? b?.updated_at ?? undefined;
}

/**
 * GET a CoinGecko endpoint. Retries transient failures (timeouts, 5xx, 429)
 * with backoff. The whole JSON body is what the receipt hash fingerprints.
 */
export async function cgGet<T>(endpoint: string, params: Record<string, string | undefined>, opts: { revalidate: number }): Promise<CgResult<T>> {
  const key = apiKey();
  if (!key) throw new CgError("missing_key", "COIN_GECKO_API_KEY is not configured", endpoint);

  const clean = Object.fromEntries(Object.entries(params).filter((e): e is [string, string] => e[1] != null && e[1] !== ""));
  const url = `${baseUrl()}${endpoint}${Object.keys(clean).length ? `?${new URLSearchParams(clean)}` : ""}`;
  let lastError: CgError | null = null;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    let res: Response;
    try {
      res = await fetch(url, {
        headers: { Accept: "application/json", "x-cg-pro-api-key": key },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: opts.revalidate },
      });
    } catch (err) {
      const timedOut = err instanceof Error && (err.name === "TimeoutError" || err.name === "AbortError");
      lastError = new CgError(timedOut ? "timeout" : "unavailable", timedOut ? "CoinGecko request timed out" : "Could not reach CoinGecko", endpoint);
      console.warn(`[coingecko] ${endpoint} attempt ${attempt} failed: ${lastError.kind}`);
      if (attempt < MAX_ATTEMPTS) await sleep(300 * 2 ** (attempt - 1));
      continue;
    }

    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }

    if (!res.ok) {
      const kind = kindForHttp(res.status);
      const b = body as { status?: { error_message?: string }; error?: string } | null;
      lastError = new CgError(kind, b?.status?.error_message || b?.error || `CoinGecko responded with HTTP ${res.status}`, endpoint, res.status);
      console.warn(`[coingecko] ${endpoint} → ${res.status} ${kind}`);
      if ((kind === "rate_limited" || kind === "unavailable") && attempt < MAX_ATTEMPTS) {
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 5) * 1000 : 500 * 2 ** (attempt - 1));
        continue;
      }
      throw lastError;
    }
    if (body == null) throw new CgError("malformed", "CoinGecko response was not JSON", endpoint, res.status);

    // A Next data-cache hit replays the stored response, Date header included,
    // so this is when CoinGecko actually answered, not when the cache was read.
    const served = Date.parse(res.headers.get("date") ?? "");
    const hash = responseHash(body);
    stashEvidence(hash, body);
    return {
      data: body as T,
      meta: {
        endpoint,
        params: clean,
        retrievedAt: new Date(Number.isFinite(served) ? served : Date.now()).toISOString(),
        sourceTimestamp: sourceTime(body),
        responseHash: hash,
        mode: "live",
      },
    };
  }

  throw lastError ?? new CgError("unavailable", "CoinGecko request failed", endpoint);
}

/** User-facing copy for each error kind. */
export function describeCgError(err: unknown): { title: string; detail: string; kind: CgErrorKind } {
  const kind: CgErrorKind = err instanceof CgError ? err.kind : "unavailable";
  const copy: Record<CgErrorKind, [string, string]> = {
    missing_key: ["CoinGecko API key not configured", "Set COIN_GECKO_API_KEY on the server to load live CoinGecko data."],
    invalid_key: ["CoinGecko rejected the API key", "Check that COIN_GECKO_API_KEY is a valid Pro API key."],
    forbidden: ["Not available on this CoinGecko plan", "This endpoint is not included in the configured API plan."],
    rate_limited: ["CoinGecko rate limit reached", "Too many requests in a short window. Try again in a minute."],
    not_found: ["Not found in CoinGecko data", "CoinGecko returned no record for this identifier."],
    bad_request: ["CoinGecko couldn't process this request", "The identifier may be invalid."],
    timeout: ["CoinGecko took too long to respond", "The request timed out. Try again."],
    unavailable: ["CoinGecko couldn't return this data right now", "The API is unreachable or returned an error."],
    malformed: ["Unexpected CoinGecko response", "The response did not match the documented shape."],
  };
  const [title, detail] = copy[kind];
  return { title, detail, kind };
}
