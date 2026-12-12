import { NextResponse, type NextRequest } from "next/server";
import { DOORS, DOORS_AS_OF, REGION_LABEL, access, doorFor, type Region } from "@/lib/doors";

const plain = ({ match, ...d }: (typeof DOORS)[number]) => (void match, d);

/** GET /api/doors[?issuer=Ondo&region=SG]: the sourced issuer door registry. */
export function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const issuer = sp.get("issuer");
  const region = sp.get("region")?.toUpperCase() as Region | undefined;
  if (region && !(region in REGION_LABEL)) {
    return NextResponse.json({ error: { kind: "bad_request", title: "Invalid region", detail: Object.keys(REGION_LABEL).join(", ") } }, { status: 400 });
  }
  if (!issuer) return NextResponse.json({ asOf: DOORS_AS_OF, doors: DOORS.map(plain) });
  const d = doorFor(issuer);
  if (!d) return NextResponse.json({ error: { kind: "not_found", title: "Issuer not in the door registry" } }, { status: 404 });
  return NextResponse.json({ asOf: DOORS_AS_OF, door: plain(d), access: region ? access(d, region) : null });
}
