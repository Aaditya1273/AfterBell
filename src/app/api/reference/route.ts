import { NextResponse, type NextRequest } from "next/server";
import { getDailyBars, getReference } from "@/lib/api/reference";
import { badRequest } from "@/lib/api/http";

/** GET /api/reference?symbol=TSLA: listed-share price and the last 15 session opens (outside CoinGecko, Yahoo Finance). */
export async function GET(req: NextRequest) {
  const symbol = req.nextUrl.searchParams.get("symbol")?.toUpperCase() ?? "";
  if (!/^[A-Z][A-Z0-9.\-]{0,9}$/.test(symbol)) return badRequest("symbol must be a US ticker");
  const [reference, bars] = await Promise.all([getReference(symbol), getDailyBars(symbol, "1mo")]);
  if (!reference) return NextResponse.json({ error: { kind: "not_found", title: `No listed-share reference for ${symbol}` } }, { status: 404 });
  return NextResponse.json({ reference, bars: bars.slice(-15) });
}
