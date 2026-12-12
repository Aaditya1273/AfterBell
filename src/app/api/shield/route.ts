import { NextResponse, type NextRequest } from "next/server";
import { SOLANA_ADDRESS } from "@/lib/api/wallet";
import { shieldForWallet, shieldManual } from "@/lib/api/shield";
import { badRequest, jsonError } from "@/lib/api/http";

const COIN = /^[a-z0-9][a-z0-9-]{0,99}$/;

/**
 * GET /api/shield?address=<Solana address>
 *   Every Kamino xStocks loan the wallet holds, graded against every closure in the Reopen Ledger.
 * GET /api/shield?coin_id=tesla-xstock&collateral=10000&debt=6000&liq_ltv=0.75
 *   A what-if loan on one tokenized stock.
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  try {
    const address = q.get("address")?.trim();
    if (address) {
      if (!SOLANA_ADDRESS.test(address)) return badRequest("address must be a Solana wallet address (base58, 32–44 characters)");
      return NextResponse.json(await shieldForWallet(address), { headers: { "cache-control": "private, max-age=30" } });
    }
    const coinId = q.get("coin_id") ?? "";
    const collateral = Number(q.get("collateral"));
    const debt = Number(q.get("debt"));
    const ltv = Number(q.get("liq_ltv") ?? "0.75");
    if (!COIN.test(coinId)) return badRequest("Pass address, or coin_id with collateral, debt and liq_ltv");
    if (!(collateral > 0 && collateral <= 1e9) || !(debt >= 0 && debt <= 1e9)) return badRequest("collateral and debt must be USD amounts (collateral > 0)");
    if (!(ltv > 0 && ltv < 1)) return badRequest("liq_ltv must be a fraction between 0 and 1, e.g. 0.75");
    return NextResponse.json(await shieldManual({ coinId, collateralUsd: collateral, debtUsd: debt, liquidationLtv: ltv }), { headers: { "cache-control": "public, max-age=60" } });
  } catch (err) {
    if (err instanceof Error && /not an indexed/.test(err.message)) return badRequest(err.message);
    return jsonError(err);
  }
}
