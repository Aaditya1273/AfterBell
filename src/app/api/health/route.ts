import { NextResponse } from "next/server";
import { hasCgKey } from "@/lib/api/coingecko";
import { LEDGER_SNAPSHOT } from "@/lib/api/ledger";
import { readSnapshot } from "@/lib/api/snapshot";
import { REFRESH_CRON, lastScheduledRun } from "@/lib/freshness";

/**
 * GET /api/health: are the precomputed snapshots meeting their freshness
 * target? 200 when they are, 503 when not, so an uptime monitor can alert.
 */
export async function GET() {
  const now = new Date();
  const check = async (key: string) => {
    const s = await readSnapshot<unknown>(key);
    return s ? { builtAt: s.builtAt, fresh: s.fresh, ageMinutes: Math.round((now.getTime() - Date.parse(s.builtAt)) / 60_000) } : { builtAt: null, fresh: false, ageMinutes: null };
  };
  const [ledger, bellGap] = await Promise.all([check(LEDGER_SNAPSHOT), check("bell-gap:tesla")]);
  const ok = hasCgKey() && ledger.fresh && bellGap.fresh;
  return NextResponse.json(
    { ok, now: now.toISOString(), schedule: `${REFRESH_CRON} (UTC)`, lastScheduledRun: lastScheduledRun(now).toISOString(), coingeckoKey: hasCgKey(), snapshots: { ledger, bellGap } },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } }
  );
}
