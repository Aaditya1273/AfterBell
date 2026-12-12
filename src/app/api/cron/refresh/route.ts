import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getBellGap } from "@/lib/api/bell-gap";
import { LEDGER_SNAPSHOT, buildLedgerBasket } from "@/lib/api/ledger";
import { getPassport } from "@/lib/api/rwa";
import { rebuildSnapshot } from "@/lib/api/snapshot";

const JOBS = {
  ledger: () => rebuildSnapshot(LEDGER_SNAPSHOT, () => buildLedgerBasket()),
  "bell-gap": () => rebuildSnapshot("bell-gap:tesla", async () => getBellGap(await getPassport("tesla"))),
} as const;

const authorized = (got: string | null) => {
  const want = process.env.CRON_SECRET;
  if (!want || !got || got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
};

/**
 * GET /api/cron/refresh?job=ledger|bell-gap (header x-cron-secret).
 * Called by the Worker's scheduled handler after each US open; each job runs in
 * its own invocation so it gets its own subrequest budget.
 */
export async function GET(req: NextRequest) {
  if (!authorized(req.headers.get("x-cron-secret"))) return NextResponse.json({ error: { kind: "forbidden" } }, { status: 403 });
  const job = req.nextUrl.searchParams.get("job") as keyof typeof JOBS | null;
  if (!job || !(job in JOBS)) return NextResponse.json({ error: { kind: "bad_request", detail: Object.keys(JOBS).join(", ") } }, { status: 400 });
  const started = Date.now();
  try {
    const s = await JOBS[job]();
    return NextResponse.json({ job, ok: Boolean(s), builtAt: s?.builtAt ?? null, ms: Date.now() - started });
  } catch (err) {
    console.error(`[cron] ${job} failed`, err);
    return NextResponse.json({ job, ok: false, error: err instanceof Error ? err.message : String(err), ms: Date.now() - started }, { status: 502 });
  }
}
