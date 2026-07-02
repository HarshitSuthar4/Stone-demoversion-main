import { prisma } from "@/lib/prisma";

// Flat shape the admin Dashboard already renders (app/admin/adminData.ts `Activity`).
export interface ActivityDTO {
  who: string;
  action: string;
  target: string;
  time: string; // ISO — the Dashboard can format this however it likes
  type: string;
}

// Best-effort activity logging — called from the write-side of admin actions
// (stone create/update/publish, inquiry submission, media upload, ...).
// Never throws: a logging failure must never fail the action it's logging.
export async function logActivity(entry: {
  actorId?: string | null;
  actorName: string;
  action: string;
  target?: string;
  type: string;
}): Promise<void> {
  try {
    await prisma.activityLog.create({
      data: {
        actorId: entry.actorId ?? null,
        actorName: entry.actorName,
        action: entry.action,
        target: entry.target ?? null,
        type: entry.type,
      },
    });
  } catch (err) {
    console.error("logActivity: failed to write activity log", err);
  }
}

export async function listRecentActivity(limit = 10): Promise<ActivityDTO[]> {
  const rows = await prisma.activityLog.findMany({
    where: { isDeleted: false },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map((r) => ({
    who: r.actorName ?? "System",
    action: r.action,
    target: r.target ?? "",
    time: r.createdAt.toISOString(),
    type: r.type ?? "edit",
  }));
}
