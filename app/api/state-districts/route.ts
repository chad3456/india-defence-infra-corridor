/** One state's district outlines and measured values, for the state console: /api/state-districts?state=<slug>. */
import { NextResponse, type NextRequest } from "next/server";
import { districtPayload } from "@/lib/state-console";

export const revalidate = 3600;

export function GET(req: NextRequest): NextResponse {
  const slug = req.nextUrl.searchParams.get("state") ?? "";
  const res = /^[a-z-]{2,60}$/.test(slug) ? districtPayload(slug) : null;
  if (!res) return NextResponse.json({ error: "unknown state" }, { status: 404 });
  return NextResponse.json(res, { headers: { "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
