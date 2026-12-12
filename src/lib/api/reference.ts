import "server-only";
import { responseHash } from "@/lib/receipt";
import type { ReferencePrice } from "@/lib/types";

/**
 * Listed-share reference prices. CoinGecko has no quote for the underlying stock,
 * so these come from Yahoo Finance's public chart API and are always labelled
 * "outside CoinGecko" (verificationStatus "external"), never "verified".
 *
 * ponytail: unofficial keyless Yahoo endpoint, fine for a demo; swap for a
 * licensed feed (Polygon, Nasdaq Basic) before any commercial use.
 */

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart";
const TICKER = /^[A-Z][A-Z0-9.\-]{0,9}$/;

interface YahooChart {
  chart?: {
    result?: {
      meta?: { regularMarketPrice?: number; regularMarketTime?: number; currency?: string; previousClose?: number };
      timestamp?: number[];
      indicators?: { quote?: { open?: (number | null)[]; close?: (number | null)[] }[] };
    }[];
  };
}


export interface DailyBar {
  /** Session open instant (ISO, UTC). */
  at: string;
  open: number;
  close: number;
}

async function chart(symbol: string, params: Record<string, string>, revalidate: number) {
  if (!TICKER.test(symbol)) return null;
  const url = `${BASE}/${symbol}`;
  try {
    const res = await fetch(`${url}?${new URLSearchParams(params)}`, {
      headers: { "User-Agent": "Mozilla/5.0 (AfterBell reference check)", Accept: "application/json" },
      signal: AbortSignal.timeout(7_000),
      next: { revalidate },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as YahooChart;
    const r = body.chart?.result?.[0];
    const served = Date.parse(res.headers.get("date") ?? "");
    return r ? { r, body, url, retrievedAt: new Date(Number.isFinite(served) ? served : Date.now()).toISOString() } : null;
  } catch {
    return null;
  }
}

const iso = (sec: number | undefined) => (typeof sec === "number" ? new Date(sec * 1000).toISOString() : null);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Regular + extended-hours reference for one US ticker. Null when Yahoo has no such listing. */
export async function getReference(symbol: string): Promise<ReferencePrice | null> {
  const params = { interval: "5m", range: "2d", includePrePost: "true" };
  const c = await chart(symbol.toUpperCase(), params, 120);
  if (!c) return null;
  const { r, body, url, retrievedAt } = c;
  const regular = num(r.meta?.regularMarketPrice);
  const regularAt = iso(r.meta?.regularMarketTime);
  if (regular == null) return null;

  // Latest non-null 5m close after the regular print = the extended-hours price.
  const ts = r.timestamp ?? [];
  const closes = r.indicators?.quote?.[0]?.close ?? [];
  let extended: number | null = null;
  let extendedAt: string | null = null;
  let extendedIndex = -1;
  for (let i = ts.length - 1; i >= 0; i--) {
    const v = num(closes[i]);
    if (v == null) continue;
    if (ts[i] > (r.meta?.regularMarketTime ?? Infinity)) {
      extended = v;
      extendedAt = iso(ts[i]);
      extendedIndex = i;
    }
    break;
  }
  const hash = responseHash(body);
  const base = { source: "Yahoo Finance" as const, endpoint: url, params, retrievedAt, responseHash: hash, verificationStatus: "external" as const, mode: "live" as const };

  return {
    symbol: symbol.toUpperCase(),
    regular,
    regularAt,
    extended,
    extendedAt,
    currency: r.meta?.currency ?? "USD",
    receipt: {
      ...base,
      label: `${symbol.toUpperCase()} listed share, last regular price`,
      field: "chart.result[0].meta.regularMarketPrice",
      value: regular,
      sourceTimestamp: regularAt ?? undefined,
    },
    extendedReceipt:
      extended == null
        ? null
        : {
            ...base,
            label: `${symbol.toUpperCase()} listed share, last extended-hours print`,
            field: `chart.result[0].indicators.quote[0].close[${extendedIndex}]`,
            value: extended,
            sourceTimestamp: extendedAt ?? undefined,
          },
  };
}

/** Hourly regular-session closes for the last month (the share's path on the bell-gap chart). */
export async function getHourlyBars(symbol: string): Promise<{ at: string; close: number }[]> {
  const c = await chart(symbol.toUpperCase(), { interval: "1h", range: "1mo" }, 1800);
  if (!c) return [];
  const ts = c.r.timestamp ?? [];
  const close = c.r.indicators?.quote?.[0]?.close ?? [];
  // Yahoo stamps an hourly bar at its start; move it to its end so it never leaks forward.
  return ts.flatMap((t, i) => {
    const v = num(close[i]);
    return v != null ? [{ at: new Date((t + 3600) * 1000).toISOString(), close: v }] : [];
  });
}

/** Daily session bars (open/close) for grading off-hours token prices against the reopen. */
export async function getDailyBars(symbol: string, range = "6mo", revalidate = 3600): Promise<DailyBar[]> {
  const c = await chart(symbol.toUpperCase(), { interval: "1d", range }, revalidate);
  if (!c) return [];
  const ts = c.r.timestamp ?? [];
  const q = c.r.indicators?.quote?.[0] ?? {};
  return ts.flatMap((t, i) => {
    const open = num(q.open?.[i]);
    const close = num(q.close?.[i]);
    return open != null && close != null ? [{ at: new Date(t * 1000).toISOString(), open, close }] : [];
  });
}
