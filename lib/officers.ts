import { and, eq, ne, sql } from "drizzle-orm";
import sharp from "sharp";
import { z } from "zod";
import { db } from "./db";
import { assignments, officers, services } from "./schema";
import { HttpError } from "./http";
import type { Assignment } from "./domain";

const input = z.object({
  serviceId: z.number().int().positive(),
  purpose: z.string().trim().min(1).max(50),
  name: z.string().trim().min(1).max(100).nullable(),
  removePhoto: z.boolean().optional(),
  photo: z
    .string()
    .max(1500000)
    .regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

export async function listAssignments(): Promise<Assignment[]> {
  return db
    .select({
      serviceId: assignments.serviceId,
      purpose: assignments.purpose,
      officerId: officers.id,
      name: officers.name,
      hasPhoto: sql`${officers.portrait} IS NOT NULL`.mapWith(Boolean),
    })
    .from(assignments)
    .innerJoin(officers, eq(officers.id, assignments.officerId))
    .innerJoin(services, eq(services.id, assignments.serviceId))
    .where(ne(services.kind, "partner"));
}

export async function saveAssignment(body: unknown) {
  const data = input.parse(body);
  let photo: string | null = null;
  if (data.photo) {
    try {
      const bytes = Buffer.from(data.photo.split(",")[1], "base64");
      photo = (
        await sharp(bytes, { limitInputPixels: 24000000 })
          .rotate()
          .resize(240, 320, { fit: "cover" })
          .jpeg({ quality: 85 })
          .toBuffer()
      ).toString("base64");
    } catch {
      throw new HttpError(422, "Foto petugas tidak dapat dibaca.");
    }
  }
  await db.transaction(async (tx) => {
    const [service] = await tx
      .select()
      .from(services)
      .where(eq(services.id, data.serviceId))
      .for("update");
    if (!service || service.kind === "partner")
      throw new HttpError(
        422,
        "Penugasan petugas hanya untuk antrean Buku Tamu dan Pengaduan.",
      );
    if (![...service.purposes, "Lainnya"].includes(data.purpose))
      throw new HttpError(409, "Keperluan berubah. Muat ulang daftar layanan.");
    const match = and(
      eq(assignments.serviceId, data.serviceId),
      eq(assignments.purpose, data.purpose),
    );
    if (data.name === null) {
      await tx.delete(assignments).where(match);
      return;
    }
    const [prior] = await tx
      .select({ portrait: officers.portrait, name: officers.name })
      .from(assignments)
      .innerJoin(officers, eq(assignments.officerId, officers.id))
      .where(match);
    const portrait =
      photo ?? (data.removePhoto ? null : (prior?.portrait ?? null));
    if (prior?.name === data.name && prior.portrait === portrait) return;
    const [profile] = await tx.insert(officers).values({
      name: data.name,
      portrait,
    });
    await tx
      .insert(assignments)
      .values({
        serviceId: data.serviceId,
        purpose: data.purpose,
        officerId: profile.insertId,
      })
      .onDuplicateKeyUpdate({ set: { officerId: profile.insertId } });
  });
  return { ok: true };
}
