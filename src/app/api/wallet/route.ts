import { NextResponse, type NextRequest } from "next/server";
import { SOLANA_ADDRESS, walletCheck } from "@/lib/api/wallet";
import { badRequest, jsonError } from "@/lib/api/http";

/**
 * GET /api/wallet?address=<Solana address>
 * Every tokenized stock the wallet holds, and an AfterBell sell check for the largest few. Read-only: nothing is signed.
 */
export async function GET(req: NextRequest) {
  const address = req.nextUrl.searchParams.get("address")?.trim() ?? "";
  if (!SOLANA_ADDRESS.test(address)) return badRequest("address must be a Solana wallet address (base58, 32–44 characters)");
  try {
    return NextResponse.json(await walletCheck(address), { headers: { "cache-control": "private, max-age=30" } });
  } catch (err) {
    return jsonError(err);
  }
}
