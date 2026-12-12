import { NextResponse } from "next/server";
import { squeezeWatch } from "@/lib/api/squeeze";
import { jsonError } from "@/lib/api/http";

/**
 * GET /api/squeeze
 * Solana pools that pair meme coins against tokenized stocks, each checked by Pool Guard.
 */
export async function GET() {
  try {
    return NextResponse.json(await squeezeWatch(), { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
  } catch (err) {
    return jsonError(err);
  }
}
