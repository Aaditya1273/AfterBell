import { NextResponse, type NextRequest } from "next/server";
import { getBellGap } from "@/lib/api/bell-gap";
import { serveSnapshot } from "@/lib/api/snapshot";
import { badRequest, jsonError, parseRwaIds } from "@/lib/api/http";
import { getPassport } from "@/lib/api/rwa";

/** GET /api/bell-gap?rwa_id=tesla: last completed weekend, token vs share, hour by hour. */
export async function GET(req: NextRequest) {
  const ids = parseRwaIds(req.nextUrl.searchParams.get("rwa_id"), 1);
  if (!ids) return badRequest("rwa_id must be a single CoinGecko RWA ID, e.g. tesla");
  try {
    const s = await serveSnapshot(`bell-gap:${ids[0]}`, async () => getBellGap(await getPassport(ids[0])));
    return s
      ? NextResponse.json({ ...s.data, builtAt: s.builtAt, fresh: s.fresh })
      : NextResponse.json({ error: { kind: "not_found", title: "No completed weekend with token history" } }, { status: 404 });
  } catch (err) {
    return jsonError(err);
  }
}
