import type { InquiryDTO } from "@/lib/inquiries";

// Best-effort email notification when a new inquiry comes in. Disabled by
// default — set RESEND_API_KEY (+ NOTIFY_EMAIL_FROM / NOTIFY_EMAIL_TO) in
// .env to turn this on. Never throws: a notification failure must never
// block or fail the inquiry submission itself, since the data is already
// safely saved to the database by the time this runs.
//
// Swap the fetch body below for SendGrid/SMTP/etc if you'd rather use a
// different provider — the Resend HTTP API was picked because it needs no
// extra npm dependency.
export async function notifyNewInquiry(inquiry: InquiryDTO): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_EMAIL_FROM;
  const to = process.env.NOTIFY_EMAIL_TO;
  if (!apiKey || !from || !to) return; // not configured — silently skip

  const itemLines = inquiry.items
    .map((it) => `  • ${it.id || "(stone)"} — ${it.qty || "qty n/a"}${it.note ? ` — "${it.note}"` : ""}`)
    .join("\n");

  const text = [
    `New inquiry: ${inquiry.id}`,
    `Channel: ${inquiry.channel}`,
    `From: ${inquiry.name}${inquiry.company ? ` (${inquiry.company})` : ""}`,
    inquiry.email ? `Email: ${inquiry.email}` : null,
    inquiry.phone ? `Phone: ${inquiry.phone}` : null,
    inquiry.project ? `Project: ${inquiry.project}` : null,
    inquiry.items.length ? `Stones requested:\n${itemLines}` : null,
    inquiry.message ? `Message:\n${inquiry.message}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to,
        subject: `New inquiry from ${inquiry.name} — ${inquiry.id}`,
        text,
      }),
    });
  } catch (err) {
    // Best-effort only — log and move on.
    console.error("notifyNewInquiry: failed to send email", err);
  }
}
