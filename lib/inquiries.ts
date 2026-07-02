import { prisma } from "@/lib/prisma";

// ============================ SHAPES ============================
// The admin UI (app/admin/InquiriesPage.tsx, Dashboard.tsx, adminData.ts)
// was originally built against demo data using a 5-state status vocabulary
// ('new' | 'in-progress' | 'quoted' | 'won' | 'archived'). The Prisma schema
// models a 4-state enum instead (new | in_progress | quoted | closed) with
// no separate "won" state. We map schema -> UI status here so the existing
// admin components keep working unchanged; "closed" reads as "archived" in
// the UI, since the schema has no distinct "won" concept.
export type UiInquiryStatus = "new" | "in-progress" | "quoted" | "archived";
type DbInquiryStatus = "new" | "in_progress" | "quoted" | "closed";

const DB_TO_UI: Record<DbInquiryStatus, UiInquiryStatus> = {
  new: "new",
  in_progress: "in-progress",
  quoted: "quoted",
  closed: "archived",
};
const UI_TO_DB: Record<UiInquiryStatus, DbInquiryStatus> = {
  new: "new",
  "in-progress": "in_progress",
  quoted: "quoted",
  archived: "closed",
};

export function isUiInquiryStatus(v: unknown): v is UiInquiryStatus {
  return v === "new" || v === "in-progress" || v === "quoted" || v === "archived";
}

// Flat shape the admin UI already consumes (app/admin/adminData.ts `Inquiry`).
export interface InquiryDTO {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  channel: string;
  date: string; // ISO
  status: UiInquiryStatus;
  project: string;
  items: { id: string; qty: string; note?: string }[];
  message: string;
}

const inquiryInclude = {
  items: {
    where: { isDeleted: false },
    orderBy: { sort: "asc" as const },
    include: { stone: { select: { slug: true } } },
  },
} as const;

type InquiryRow = Awaited<
  ReturnType<typeof prisma.inquiry.findFirstOrThrow<{ include: typeof inquiryInclude }>>
>;

function toDTO(row: InquiryRow): InquiryDTO {
  return {
    id: row.id,
    name: row.name,
    company: row.company ?? "",
    email: row.email ?? "",
    phone: row.phone ?? "",
    channel: row.channel ?? "",
    date: row.receivedAt.toISOString(),
    status: DB_TO_UI[row.status as DbInquiryStatus] ?? "new",
    project: row.project ?? "",
    items: row.items.map((it) => ({
      // Prefer the linked stone's slug (matches the public site's id scheme);
      // fall back to the freeform stoneRef captured at submission time.
      id: it.stone?.slug ?? it.stoneRef ?? "",
      qty: it.qty ?? "",
      note: it.note ?? undefined,
    })),
    message: row.message ?? "",
  };
}

// ============================ READ ============================

export async function listInquiries(): Promise<InquiryDTO[]> {
  const rows = await prisma.inquiry.findMany({
    where: { isDeleted: false },
    include: inquiryInclude,
    orderBy: { receivedAt: "desc" },
  });
  return rows.map(toDTO);
}

// ============================ WRITE ============================

export interface CreateInquiryItemInput {
  stoneId?: string; // slug or uuid of a catalogue stone, if the item refers to one
  stoneRef?: string; // freeform label, used when there's no catalogue link
  qty?: string;
  note?: string;
}

export interface CreateInquiryInput {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  channel: string; // "Contact form" | "Palette"
  project?: string;
  message?: string;
  items?: CreateInquiryItemInput[];
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

// Coerce an untrusted JSON body into a CreateInquiryInput. Returns null if
// required fields are missing.
export function parseInquiryInput(body: unknown): CreateInquiryInput | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const name = str(b.name);
  const channel = str(b.channel) || "Contact form";
  if (!name) return null;

  const rawItems = Array.isArray(b.items) ? b.items : [];
  const items: CreateInquiryItemInput[] = rawItems
    .map((raw) => {
      const it = (raw ?? {}) as Record<string, unknown>;
      return {
        stoneId: str(it.stoneId) || undefined,
        stoneRef: str(it.stoneRef) || undefined,
        qty: str(it.qty) || undefined,
        note: str(it.note) || undefined,
      };
    })
    .filter((it) => it.stoneId || it.stoneRef);

  return {
    name,
    company: str(b.company) || undefined,
    email: str(b.email) || undefined,
    phone: str(b.phone) || undefined,
    channel,
    project: str(b.project) || undefined,
    message: str(b.message) || undefined,
    items,
  };
}

// Resolve a stone slug/uuid to its internal uuid, for linking InquiryItem ->
// Stone. Returns null (not an error) if it doesn't match any stone — the
// freeform stoneRef is kept either way so the item still displays.
async function resolveStoneId(idOrSlug: string): Promise<string | null> {
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  const row = await prisma.stone.findFirst({
    where: {
      isDeleted: false,
      OR: isUuid ? [{ slug: idOrSlug }, { id: idOrSlug }] : [{ slug: idOrSlug }],
    },
    select: { id: true },
  });
  return row?.id ?? null;
}

export async function createInquiry(input: CreateInquiryInput): Promise<InquiryDTO> {
  const id = `INQ-${Date.now().toString(36).toUpperCase()}`;

  const itemsWithStoneId = await Promise.all(
    (input.items ?? []).map(async (it) => ({
      stoneId: it.stoneId ? await resolveStoneId(it.stoneId) : null,
      stoneRef: it.stoneRef ?? it.stoneId ?? null,
      qty: it.qty ?? null,
      note: it.note ?? null,
    }))
  );

  const created = await prisma.inquiry.create({
    data: {
      id,
      name: input.name,
      company: input.company,
      email: input.email,
      phone: input.phone,
      channel: input.channel,
      project: input.project,
      message: input.message,
      status: "new",
      items: {
        create: itemsWithStoneId.map((it, sort) => ({ ...it, sort })),
      },
    },
    include: inquiryInclude,
  });

  return toDTO(created);
}

export async function setInquiryStatus(
  id: string,
  uiStatus: UiInquiryStatus
): Promise<InquiryDTO | null> {
  const existing = await prisma.inquiry.findFirst({
    where: { id, isDeleted: false },
    select: { id: true },
  });
  if (!existing) return null;

  const updated = await prisma.inquiry.update({
    where: { id },
    data: { status: UI_TO_DB[uiStatus] },
    include: inquiryInclude,
  });
  return toDTO(updated);
}
