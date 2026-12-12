import { NextResponse, type NextRequest } from "next/server";
import { quoteSnapshots } from "@/lib/api/rwa";
import { badRequest, jsonError, parseRwaIds } from "@/lib/api/http";

/** GET /api/rwa/quotes?rwa_id=tesla,nvidia — batched tokenized quotes via CoinGecko /rwas/markets. */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const ids = parseRwaIds(sp.get("rwa_id"));
  if (!ids) return badRequest("rwa_id must be comma-separated CoinGecko RWA IDs (max 50)");
  try {
    return NextResponse.json(await quoteSnapshots(ids));
  } catch (err) {
    return jsonError(err);
  }
}
