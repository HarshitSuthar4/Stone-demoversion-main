import { NextResponse } from "next/server";
import { listInquiries, createInquiry, parseInquiryInput } from "@/lib/inquiries";
import { notifyNewInquiry } from "@/lib/notify";
import { logActivity } from "@/lib/activity";

// Always hit the DB — don't let Next cache this route as static.
export const dynamic = "force-dynamic";

// GET /api/inquiries — full list for the admin Inquiries page + Dashboard.
// Protected by middleware.ts (same treatment as /api/media: back-office only).
export async function GET() {
  const rows = await listInquiries();
  return NextResponse.json(rows);
}

// POST /api/inquiries — public endpoint: the Contact form and the Project
// Palette "Request Project Consultation" flow both submit here.
export async function POST(request: Request) {
  const input = parseInquiryInput(await request.json().catch(() => ({})));

  if (!input) {
    return NextResponse.json({ error: "กรุณากรอกชื่อ" }, { status: 400 });
  }

  const inquiry = await createInquiry(input);

  // Fire-and-forget — never let a notification/logging failure fail the submission.
  notifyNewInquiry(inquiry).catch(() => {});
  logActivity({
    actorName: "System",
    action: `คำขอใหม่จาก (${inquiry.channel})`,
    target: inquiry.company || inquiry.name,
    type: "inquiry",
  });

  return NextResponse.json(inquiry, { status: 201 });
}
