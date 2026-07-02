import { NextResponse } from "next/server";
import { listRecentActivity } from "@/lib/activity";

// Always hit the DB — don't let Next cache this route as static.
export const dynamic = "force-dynamic";

// GET /api/activity — recent activity feed for the admin Dashboard.
// Back-office only — protected by middleware.ts.
export async function GET() {
  const rows = await listRecentActivity(10);
  return NextResponse.json(rows);
}
