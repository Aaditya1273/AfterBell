import { NextResponse, type NextRequest } from "next/server";
import { checkTrade } from "@/lib/api/check";
import { badRequest, jsonError, parseRwaIds } from "@/lib/api/http";
import { REGION_LABEL, type Region } from "@/lib/doors";

/**
 * GET /api/check?rwa_id=tesla&side=buy&size=1000[&coin_id=tesla-xstock][&region=SG]
 * AfterBell pre-trade check: verdict + the evidence rows and receipts behind it.
 */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const ids = parseRwaIds(sp.get("rwa_id"), 1);
  if (!ids) return badRequest("rwa_id must be a single CoinGecko RWA ID, e.g. tesla");
  const side = sp.get("side") ?? "buy";
  if (side !== "buy" && side !== "sell") return badRequest("side must be buy or sell");
  const size = Number(sp.get("size") ?? 1000);
  if (!Number.isFinite(size) || size <= 0 || size > 10_000_000) return badRequest("size must be a USD amount between 0 and 10,000,000");
  const coinId = sp.get("coin_id") ?? undefined;
  if (coinId && !/^[a-z0-9][a-z0-9-]{0,99}$/.test(coinId)) return badRequest("coin_id must be a CoinGecko coin ID, e.g. tesla-xstock");
  const region = sp.get("region")?.toUpperCase();
  if (region && !(region in REGION_LABEL)) return badRequest(`region must be one of ${Object.keys(REGION_LABEL).join(", ")}`);
  try {
    return NextResponse.json(await checkTrade({ rwaId: ids[0], coinId, side, sizeUsd: size, region: region as Region | undefined }));
  } catch (err) {
    return jsonError(err);
  }
}
