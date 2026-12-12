import "server-only";
import { NextResponse } from "next/server";
import { CgError, describeCgError } from "./coingecko";

const STATUS: Record<string, number> = {
  missing_key: 503,
  invalid_key: 502,
  forbidden: 502,
  rate_limited: 429,
  not_found: 404,
  bad_request: 400,
  timeout: 504,
  unavailable: 502,
  malformed: 502,
};

/** Structured JSON error. Never includes secrets; `message` is CoinGecko's own error message. */
export function jsonError(err: unknown) {
  const { title, detail, kind } = describeCgError(err);
  const endpoint = err instanceof CgError ? err.endpoint : undefined;
  const message = err instanceof CgError ? err.message : undefined;
  return NextResponse.json({ error: { kind, title, detail, message, endpoint } }, { status: STATUS[kind] ?? 500 });
}

/** CoinGecko RWA IDs (lower-case slugs, e.g. "tesla"), comma-separated. Sorted so `b,a` and `a,b` share one cache entry. */
export function parseRwaIds(raw: string | null, max = 50): string[] | null {
  if (!raw || !/^[a-z0-9][a-z0-9-]{0,99}(,[a-z0-9][a-z0-9-]{0,99})*$/.test(raw)) return null;
  const ids = [...new Set(raw.split(","))].sort();
  return ids.length && ids.length <= max ? ids : null;
}

export const badRequest = (message: string) =>
  NextResponse.json({ error: { kind: "bad_request", title: "Invalid request", detail: message } }, { status: 400 });
