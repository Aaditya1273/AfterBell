import { NextResponse, type NextRequest } from "next/server";
import { getAssetLedger, getLedgerBasket } from "@/lib/api/ledger";
import { badRequest, jsonError, parseRwaIds } from "@/lib/api/http";
import type { AssetLedger } from "@/lib/api/ledger";

const COLS = ["rwa_id", "asset", "coin_id", "token", "issuer", "kind", "closed_at", "reopen_at", "share_last_close", "share_reopen", "samples", "median_premium_bps", "last_close_error_bps", "token_beat_close", "token_low_bps"];

/** Every graded window as one CSV row: the Reopen Ledger as a dataset anyone can re-analyse. */
function csv(assets: AssetLedger[]): Response {
  const rows = assets.flatMap((a) =>
    a.tokens.flatMap((t) =>
      t.windows.map((w) => [a.rwaId, a.symbol, t.coinId, t.symbol ?? "", t.issuer ?? "", w.kind, w.closedAt, w.reopenAt, w.lastClose, w.reopen, w.samples, w.medianPremiumBps, w.lastCloseErrorBps, w.tokenBeatClose, w.tokenLowBps ?? ""])
    )
  );
  const esc = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));
  const body = [COLS, ...rows].map((r) => r.map(esc).join(",")).join("\n") + "\n";
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="afterbell-reopen-ledger.csv"' } });
}

/**
 * GET /api/ledger             → headline basket (top stock RWAs)
 * GET /api/ledger?rwa_id=tesla  → one asset: every closed window graded against the reopen
 * Add format=csv for every graded window as CSV.
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("rwa_id");
  const asCsv = req.nextUrl.searchParams.get("format") === "csv";
  try {
    if (!raw) {
      const b = await getLedgerBasket();
      return asCsv ? csv(b.assets) : NextResponse.json(b);
    }
    const ids = parseRwaIds(raw, 1);
    if (!ids) return badRequest("rwa_id must be a single CoinGecko RWA ID, e.g. tesla");
    const a = await getAssetLedger(ids[0]);
    return asCsv ? csv([a]) : NextResponse.json(a);
  } catch (err) {
    return jsonError(err);
  }
}
