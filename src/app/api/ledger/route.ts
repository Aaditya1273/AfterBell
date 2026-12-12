import { NextResponse, type NextRequest } from "next/server";
import { getAssetLedger, getLedgerBasket } from "@/lib/api/ledger";
import { badRequest, jsonError, parseRwaIds } from "@/lib/api/http";

/**
 * GET /api/ledger             → headline basket (top stock RWAs)
 * GET /api/ledger?rwa_id=tesla  → one asset: every closed window graded against the reopen
 */
export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("rwa_id");
  try {
    if (!raw) return NextResponse.json(await getLedgerBasket());
    const ids = parseRwaIds(raw, 1);
    if (!ids) return badRequest("rwa_id must be a single CoinGecko RWA ID, e.g. tesla");
    return NextResponse.json(await getAssetLedger(ids[0]));
  } catch (err) {
    return jsonError(err);
  }
}
