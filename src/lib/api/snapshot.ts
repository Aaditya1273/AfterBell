import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isFresh } from "@/lib/freshness";

/**
 * Precomputed results ("snapshots") in Workers KV. A scheduled job builds them
 * after each US open; requests only read them. Readers always get the last
 * good snapshot with its build time, so nothing waits on a cold rebuild and
 * an upstream outage degrades to "older data, labelled", never to an error.
 */

interface Kv {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface Snapshot<T> {
  data: T;
  builtAt: string;
  fresh: boolean;
}

// cg1: CoinGecko data (12 Dec 2026). Never reads a snapshot built from another source.
const PREFIX = "snapshot:cg1:";

function bindings(): { kv: Kv | null; waitUntil: (p: Promise<unknown>) => void } {
  try {
    const { env, ctx } = getCloudflareContext();
    return { kv: (env as unknown as { NEXT_INC_CACHE_KV?: Kv }).NEXT_INC_CACHE_KV ?? null, waitUntil: (p) => ctx.waitUntil(p) };
  } catch {
    // Local `next dev`/tests: no Workers context, so no snapshots; callers build live.
    return { kv: null, waitUntil: (p) => void p.catch(() => undefined) };
  }
}

export async function readSnapshot<T>(key: string): Promise<Snapshot<T> | null> {
  const { kv } = bindings();
  const raw = await kv?.get(PREFIX + key).catch(() => null);
  if (!raw) return null;
  const s = JSON.parse(raw) as { data: T; builtAt: string };
  return { ...s, fresh: isFresh(s.builtAt) };
}

/** Build now and store. Used by the scheduled refresh. Never stores an empty result. */
export async function rebuildSnapshot<T>(key: string, build: () => Promise<T | null>): Promise<Snapshot<T> | null> {
  const data = await build();
  if (data == null) return null;
  const s = { data, builtAt: new Date().toISOString() };
  await bindings().kv?.put(PREFIX + key, JSON.stringify(s));
  return { ...s, fresh: true };
}

/**
 * Serve the stored snapshot. If there is none, build it now (first run only).
 * If it missed its freshness target (the scheduled run failed), serve it
 * anyway and rebuild in the background so the next reader gets fresh data.
 */
export async function serveSnapshot<T>(key: string, build: () => Promise<T | null>): Promise<Snapshot<T> | null> {
  const s = await readSnapshot<T>(key);
  if (!s) return rebuildSnapshot(key, build);
  if (!s.fresh) bindings().waitUntil(rebuildSnapshot(key, build).catch((e) => console.warn(`[snapshot] ${key} rebuild failed`, e)));
  return s;
}

/**
 * Every CoinGecko response AfterBell served, by its receipt hash, so `/api/evidence` can
 * return the exact bytes behind a receipt after the data cache has moved on.
 * ponytail: the Workers Cache API is per data centre and evictable; KV would be
 * global but the free plan allows 1,000 writes a day. Move to R2 if that matters.
 */
type EdgeCache = { put(k: string, r: Response): Promise<void>; match(k: string): Promise<Response | undefined> };
const edge = (): EdgeCache | null => (globalThis as unknown as { caches?: { default?: EdgeCache } }).caches?.default ?? null;
const evidenceKey = (hash: string) => `https://pulse.internal/evidence/${hash}`;

export function stashEvidence(hash: string, body: unknown): void {
  const c = edge();
  if (!c) return;
  const res = new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": "public, max-age=604800" } });
  bindings().waitUntil(c.put(evidenceKey(hash), res).catch(() => undefined));
}

export async function findEvidence(hash: string): Promise<unknown | null> {
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;
  const r = await edge()?.match(evidenceKey(hash)).catch(() => undefined);
  return r ? r.json() : null;
}
