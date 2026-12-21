import { and, count, desc, eq, gte, like, lt, or, sql } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { db } from "./db";
import {
  partnerVisits as legacyPartnerVisits,
  guests,
  partners,
} from "./legacy";
import { partnerVisits as partnerVisitRecords } from "./schema";
import { HttpError } from "./http";

export const historyParams = z
  .object({
    kind: z.enum(["guest", "partner"]),
    q: z.string().trim().max(80).default(""),
    page: z.coerce.number().int().positive().max(1000000).default(1),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "Tanggal mulai harus lebih awal atau sama dengan tanggal akhir.",
  });

type HistoryRow = {
  id: number;
  name: string;
  time: string;
  purpose: string;
  institution: string;
  occupation: string;
  photo: number;
  source?: "legacy" | "sumping";
};

type HistoryPage = {
  rows: HistoryRow[];
  page: number;
  pages: number;
  total: number;
};

export async function history(
  input: z.output<typeof historyParams>,
): Promise<HistoryPage> {
  if (input.kind === "partner") return partnerHistory(input);

  const term = "%" + input.q.replace(/[\\%_]/g, "\\$&") + "%";
  const on = and(
    input.q
      ? or(like(guests.name, term), like(guests.purpose, term))
      : undefined,
    input.from
      ? gte(guests.date, new Date(input.from + "T00:00:00+07:00"))
      : undefined,
    input.to
      ? lt(
          guests.date,
          new Date(Date.parse(input.to + "T00:00:00+07:00") + 86400000),
        )
      : undefined,
  );
  const fields = {
    id: guests.id,
    name: guests.name,
    time: sql<string>`DATE_FORMAT(CONVERT_TZ(${guests.date},'+00:00','+07:00'),'%Y-%m-%d %H:%i')`,
    purpose: guests.purpose,
    institution: guests.institution,
    occupation: guests.occupation,
    photo: sql<number>`(${guests.photo} <> '')`,
  };
  const [n] = await db.select({ n: count() }).from(guests).where(on);
  const size = 8,
    total = n.n,
    pages = Math.max(1, Math.ceil(total / size)),
    page = Math.min(input.page, pages);
  const rows = await db
    .select(fields)
    .from(guests)
    .where(on)
    .orderBy(desc(guests.date), desc(guests.id))
    .limit(size)
    .offset((page - 1) * size);
  return { rows, page, pages, total };
}

async function partnerHistory(
  input: z.output<typeof historyParams>,
): Promise<HistoryPage> {
  const term = "%" + input.q.replace(/[\\%_]/g, "\\$&") + "%";
  const legacyOn = and(
    input.q
      ? or(like(partners.name, term), like(legacyPartnerVisits.purpose, term))
      : undefined,
    input.from
      ? gte(legacyPartnerVisits.date, new Date(input.from + "T00:00:00+07:00"))
      : undefined,
    input.to
      ? lt(
          legacyPartnerVisits.date,
          new Date(Date.parse(input.to + "T00:00:00+07:00") + 86400000),
        )
      : undefined,
  );
  const followingDay = (day: string) =>
    new Date(Date.parse(day + "T00:00:00Z") + 86400000)
      .toISOString()
      .slice(0, 10);
  const currentOn = and(
    input.q
      ? or(
          like(partnerVisitRecords.name, term),
          like(partnerVisitRecords.purpose, term),
        )
      : undefined,
    input.from
      ? gte(partnerVisitRecords.createdAt, input.from + " 00:00:00")
      : undefined,
    input.to
      ? lt(partnerVisitRecords.createdAt, followingDay(input.to) + " 00:00:00")
      : undefined,
  );
  const [[legacyCount], [currentCount]] = await Promise.all([
    db
      .select({ n: count() })
      .from(legacyPartnerVisits)
      .leftJoin(partners, eq(partners.id, legacyPartnerVisits.partnerId))
      .where(legacyOn),
    db.select({ n: count() }).from(partnerVisitRecords).where(currentOn),
  ]);
  const total = legacyCount.n + currentCount.n;
  const size = 8;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(input.page, pages);
  const limit = page * size;
  const [legacyRows, currentRows] = await Promise.all([
    db
      .select({
        id: legacyPartnerVisits.id,
        name: partners.name,
        time: sql<string>`DATE_FORMAT(CONVERT_TZ(${legacyPartnerVisits.date},'+00:00','+07:00'),'%Y-%m-%d %H:%i')`,
        purpose: legacyPartnerVisits.purpose,
        photo: sql<number>`(${legacyPartnerVisits.photo} <> '')`,
      })
      .from(legacyPartnerVisits)
      .leftJoin(partners, eq(partners.id, legacyPartnerVisits.partnerId))
      .where(legacyOn)
      .orderBy(desc(legacyPartnerVisits.date), desc(legacyPartnerVisits.id))
      .limit(limit),
    db
      .select({
        id: partnerVisitRecords.id,
        name: partnerVisitRecords.name,
        time: partnerVisitRecords.createdAt,
        purpose: partnerVisitRecords.purpose,
        photo: sql<number>`(${partnerVisitRecords.photo} <> '')`,
      })
      .from(partnerVisitRecords)
      .where(currentOn)
      .orderBy(
        desc(partnerVisitRecords.createdAt),
        desc(partnerVisitRecords.id),
      )
      .limit(limit),
  ]);
  const rows = [
    ...legacyRows.map((row) => ({
      ...row,
      name: row.name ?? "Mitra",
      institution: "",
      occupation: "",
      source: "legacy" as const,
    })),
    ...currentRows.map((row) => ({
      ...row,
      time: row.time.slice(0, 16),
      institution: "",
      occupation: "",
      source: "sumping" as const,
    })),
  ]
    .sort((a, b) => b.time.localeCompare(a.time) || b.id - a.id)
    .slice((page - 1) * size, page * size);
  return { rows, page, pages, total };
}

export type History = Awaited<ReturnType<typeof history>>;
export async function thumbnail(
  kind: "guest" | "partner",
  id: number,
  source: "legacy" | "sumping" = "legacy",
) {
  const [record] =
    kind === "partner" && source === "sumping"
      ? await db
          .select({ photo: partnerVisitRecords.photo })
          .from(partnerVisitRecords)
          .where(eq(partnerVisitRecords.id, id))
          .limit(1)
      : await db
          .select({
            photo: kind === "guest" ? guests.photo : legacyPartnerVisits.photo,
          })
          .from(kind === "guest" ? guests : legacyPartnerVisits)
          .where(eq(kind === "guest" ? guests.id : legacyPartnerVisits.id, id))
          .limit(1);
  if (!record || !/^[\w.-]+\.(png|jpe?g|webp)$/i.test(record.photo))
    throw new HttpError(404, "Foto tidak tersedia.");
  const root =
    kind === "guest"
      ? process.env.GUEST_PHOTO_DIR
      : source === "sumping"
        ? process.env.SUMPING_PARTNER_PHOTO_DIR || ".data/mitra"
        : process.env.PARTNER_PHOTO_DIR;
  if (!root) throw new HttpError(404, "Foto tidak tersedia.");
  try {
    const file = await readFile(path.join(root, record.photo));
    const img = await sharp(file, { limitInputPixels: 16000000 })
      .rotate()
      .resize(88, 88, { fit: "cover" })
      .webp({ quality: 72 })
      .toBuffer();
    return new Response(new Uint8Array(img), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, max-age=900",
      },
    });
  } catch {
    throw new HttpError(404, "Foto tidak tersedia.");
  }
}
