import { NextResponse } from "next/server";
import { marketSession } from "@/lib/session";

/** GET /api/session: US cash-session state ("is the door open?") and the next open. */
export function GET() {
  return NextResponse.json({ ...marketSession(), now: new Date().toISOString() });
}
