import { and, count, desc, eq, gte, like, lt, or, sql } from "drizzle-orm";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { db } from "./db";
import { guests, partners, partnerVisits } from "./legacy";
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

export async function history(input: z.output<typeof historyParams>) {
  const guest = input.kind === "guest",
    table = guest ? guests : partnerVisits;
  const term = "%" + input.q.replace(/[\\%_]/g, "\\$&") + "%";
  const on = and(
    input.q
      ? or(
          like(guest ? guests.name : partners.name, term),
          like(table.purpose, term),
        )
      : undefined,
    input.from
      ? gte(table.date, new Date(input.from + "T00:00:00+07:00"))
      : undefined,
    input.to
      ? lt(
          table.date,
          new Date(Date.parse(input.to + "T00:00:00+07:00") + 86400000),
        )
      : undefined,
  );
  const local = sql<string>`DATE_FORMAT(CONVERT_TZ(${table.date},'+00:00','+07:00'),'%Y-%m-%d %H:%i')`;
  const fields = {
    id: table.id,
    name: guest ? guests.name : partners.name,
    time: local,
    purpose: table.purpose,
    institution: guest ? guests.institution : sql<string>`''`,
    occupation: guest ? guests.occupation : sql<string>`''`,
    photo: sql<number>`(${table.photo} <> '')`,
  };
  const n = guest
    ? await db.select({ n: count() }).from(guests).where(on)
    : await db
        .select({ n: count() })
        .from(partnerVisits)
        .leftJoin(partners, eq(partners.id, partnerVisits.partnerId))
        .where(on);
  const size = 8,
    total = n[0].n,
    pages = Math.max(1, Math.ceil(total / size)),
    page = Math.min(input.page, pages);
  const base = guest
    ? db.select(fields).from(guests)
    : db
        .select(fields)
        .from(partnerVisits)
        .leftJoin(partners, eq(partners.id, partnerVisits.partnerId));
  const rows = await base
    .where(on)
    .orderBy(desc(table.date), desc(table.id))
    .limit(size)
    .offset((page - 1) * size);
  return { rows, page, pages, total };
}
export type History = Awaited<ReturnType<typeof history>>;
export async function thumbnail(kind: "guest" | "partner", id: number) {
  const table = kind === "guest" ? guests : partnerVisits;
  const [record] = await db
    .select({ photo: table.photo })
    .from(table)
    .where(eq(table.id, id))
    .limit(1);
  if (!record || !/^[\w.-]+\.(png|jpe?g|webp)$/i.test(record.photo))
    throw new HttpError(404, "Foto tidak tersedia.");
  const root =
    kind === "guest"
      ? process.env.GUEST_PHOTO_DIR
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
