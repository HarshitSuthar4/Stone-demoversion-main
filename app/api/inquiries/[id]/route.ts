import { NextResponse } from "next/server";
import { setInquiryStatus, isUiInquiryStatus } from "@/lib/inquiries";

// Always hit the DB — don't let Next cache this route as static.
export const dynamic = "force-dynamic";

// PATCH /api/inquiries/:id — update status (admin Inquiries drawer).
// Protected by middleware.ts (back-office only, viewers excluded).
export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  const body = (await request.json().catch(() => ({}))) as { status?: string };

  if (!isUiInquiryStatus(body.status)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }

  const inquiry = await setInquiryStatus(params.id, body.status);
  if (!inquiry) {
    return NextResponse.json({ error: "inquiry not found" }, { status: 404 });
  }
  return NextResponse.json(inquiry);
}
