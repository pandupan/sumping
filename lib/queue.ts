import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  lte,
  sql,
} from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db } from "./db";
import {
  assignments,
  complaints,
  days,
  officers,
  partnerVisits as partnerVisitRecords,
  services,
  tickets,
} from "./schema";
import {
  guests,
  partnerVisits as legacyPartnerVisits,
  partners,
} from "./legacy";
import {
  actionInput,
  today,
  wibNow,
  type Visit,
  type VisitRegistration,
} from "./domain";
import { HttpError } from "./http";
import type { z } from "zod";

export const receiptFields = {
  number: tickets.number,
  day: tickets.day,
  createdAt: tickets.createdAt,
  serviceName: tickets.serviceName,
  officerName: officers.name,
};
const queueFields = {
  ...receiptFields,
  id: tickets.id,
  status: tickets.status,
  name: tickets.name,
  purpose: tickets.purpose,
  calledAt: tickets.calledAt,
};
const lookupReceipt = (key: string) =>
  db
    .select(receiptFields)
    .from(tickets)
    .leftJoin(officers, eq(tickets.officerId, officers.id))
    .where(eq(tickets.requestKey, key))
    .limit(1);
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

// Kunci penghitung per hari agar dua loket tidak mendapat nomor yang sama.
async function lockDay(tx: Transaction, day: string) {
  await tx.insert(days).values({ day }).onDuplicateKeyUpdate({ set: { day } });
  const [row] = await tx
    .select()
    .from(days)
    .where(eq(days.day, day))
    .for("update");
  return row;
}
export async function identifyPartner(nik: string) {
  const [p] = await db
    .select()
    .from(partners)
    .where(eq(partners.nik, nik))
    .limit(1);
  if (!p)
    throw new HttpError(
      404,
      "NIK belum terdaftar sebagai mitra. Periksa NIK atau hubungi petugas.",
    );
  const mask = (s: string) =>
    s
      ? s
          .trim()
          .split(/\s+/)
          .map((word) => word.slice(0, 1) + "••")
          .join(" ")
      : "—";
  return {
    name: mask(p.name),
    address: mask(p.address),
    phone: p.phone ? "•••• " + p.phone.slice(-4) : "—",
    email: p.email
      ? p.email.slice(0, 1) + "•••@" + (p.email.split("@")[1] || "•••")
      : "—",
  };
}
async function savePhoto(visit: Visit) {
  const base = "C:/xampp/htdocs/aplikasi-antrian-berbasis-web-master/";
  const root = {
    guest: process.env.GUEST_PHOTO_DIR || base + "sabuta/upload",
    partner: process.env.SUMPING_PARTNER_PHOTO_DIR || ".data/mitra",
    complaint: process.env.COMPLAINT_PHOTO_DIR || ".data/pengaduan",
  }[visit.kind];
  let bytes: Buffer;
  try {
    const input = Buffer.from(
      visit.photo.slice(visit.photo.indexOf(",") + 1),
      "base64",
    );
    bytes = await sharp(input, { limitInputPixels: 8000000 })
      .rotate()
      .resize({ width: 720, withoutEnlargement: true })
      .jpeg({ quality: 84 })
      .toBuffer();
  } catch {
    throw new HttpError(
      422,
      "Foto tidak dapat dibaca. Ambil ulang foto kunjungan.",
    );
  }
  await mkdir(root, { recursive: true });
  const filename = randomUUID() + ".jpg";
  const file = path.join(root, filename);
  await writeFile(file, bytes, { flag: "wx" });
  return { filename, file };
}
async function savePartnerVisit(
  visit: Extract<Visit, { kind: "partner" }>,
): Promise<VisitRegistration> {
  const photo = await savePhoto(visit);
  try {
    const created = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({ id: partnerVisitRecords.id })
        .from(partnerVisitRecords)
        .where(eq(partnerVisitRecords.requestKey, visit.requestKey))
        .for("update");
      if (existing) return false;

      const [service] = await tx
        .select()
        .from(services)
        .where(eq(services.id, visit.serviceId))
        .for("update");
      if (!service?.active || service.kind !== visit.kind)
        throw new HttpError(
          409,
          "Layanan berubah. Kembali dan pilih layanan yang tersedia.",
        );
      if (!visit.otherPurpose && !service.purposes.includes(visit.purpose))
        throw new HttpError(
          409,
          "Pilihan keperluan berubah. Silakan pilih kembali.",
        );

      const [partner] = await tx
        .select({ id: partners.id, name: partners.name })
        .from(partners)
        .where(eq(partners.nik, visit.nik))
        .limit(1);
      if (!partner)
        throw new HttpError(422, "NIK belum terdaftar sebagai mitra.");

      await tx.insert(partnerVisitRecords).values({
        requestKey: visit.requestKey,
        partnerId: partner.id,
        name: partner.name,
        serviceName: service.name,
        purpose: visit.purpose,
        photo: photo.filename,
        createdAt: wibNow(),
      });
      return true;
    });
    if (!created) await unlink(photo.file);
    return { queued: false };
  } catch (error) {
    const [existing] = await db
      .select({ id: partnerVisitRecords.id })
      .from(partnerVisitRecords)
      .where(eq(partnerVisitRecords.requestKey, visit.requestKey))
      .limit(1)
      .catch(() => []);
    await unlink(photo.file).catch(() => {});
    if (existing) return { queued: false };
    throw error;
  }
}

export async function registerVisit(visit: Visit): Promise<VisitRegistration> {
  const prior = await lookupReceipt(visit.requestKey);
  if (prior[0]) return { ...prior[0], queued: true };
  // Mitra hanya mencatat kunjungan dan tidak mengunci atau menambah nomor harian.
  if (visit.kind === "partner") return savePartnerVisit(visit);
  const photo = await savePhoto(visit);
  let used = false;
  try {
    const result = await db.transaction(async (tx) => {
      const now = new Date();
      const stamp = wibNow(now);
      const day = stamp.slice(0, 10);
      const counter = await lockDay(tx, day);
      const [existing] = await tx
        .select(receiptFields)
        .from(tickets)
        .leftJoin(officers, eq(tickets.officerId, officers.id))
        .where(eq(tickets.requestKey, visit.requestKey))
        .for("update");
      if (existing) return { ...existing, queued: true };
      const [service] = await tx
        .select()
        .from(services)
        .where(eq(services.id, visit.serviceId))
        .for("update");
      if (!service?.active || service.kind !== visit.kind)
        throw new HttpError(
          409,
          "Layanan berubah. Kembali dan pilih layanan yang tersedia.",
        );
      if (!visit.otherPurpose && !service.purposes.includes(visit.purpose))
        throw new HttpError(
          409,
          "Pilihan keperluan berubah. Silakan pilih kembali.",
        );
      let name: string;
      let visitId: number;
      if (visit.kind === "guest") {
        name = visit.name;
        const [record] = await tx.insert(guests).values({
          name,
          date: now,
          address: visit.address,
          phone: visit.phone,
          email: visit.email,
          occupation: visit.occupation,
          institution: visit.institution,
          purpose: visit.purpose,
          photo: photo.filename,
        });
        visitId = record.insertId;
      } else {
        name = visit.name;
        const [record] = await tx.insert(complaints).values({
          phone: visit.phone,
          email: visit.email,
          detail: visit.detail,
          photo: photo.filename,
        });
        visitId = record.insertId;
      }
      // Simpan penugasan saat tiket terbit agar cetakan dan monitor menampilkan petugas yang sama.
      const [assigned] = await tx
        .select({ id: officers.id, name: officers.name })
        .from(assignments)
        .innerJoin(officers, eq(assignments.officerId, officers.id))
        .where(
          and(
            eq(assignments.serviceId, service.id),
            eq(
              assignments.purpose,
              visit.otherPurpose ? "Lainnya" : visit.purpose,
            ),
          ),
        );
      const receipt = {
        officerName: assigned?.name ?? null,
        number: counter.lastNumber + 1,
        day,
        createdAt: stamp,
        serviceName: service.name,
      };
      await tx
        .update(days)
        .set({ lastNumber: receipt.number })
        .where(eq(days.day, day));
      await tx.insert(tickets).values({
        day,
        number: receipt.number,
        createdAt: stamp,
        serviceName: service.name,
        officerId: assigned?.id ?? null,
        serviceId: service.id,
        kind: visit.kind,
        requestKey: visit.requestKey,
        visitId,
        name,
        purpose: visit.purpose,
      });
      used = true;
      return { ...receipt, queued: true };
    });
    if (!used) await unlink(photo.file);
    return result;
  } catch (error) {
    // A disconnected client can retry after the database committed.
    if (used) {
      const [committed] = await lookupReceipt(visit.requestKey);
      if (committed) return { ...committed, queued: true };
    }
    await unlink(photo.file).catch(() => {});
    throw error;
  }
}
function recentCalls(day: string, limit: number) {
  return db
    .select({
      day: tickets.day,
      number: tickets.number,
      serviceName: tickets.serviceName,
      calledAt: tickets.calledAt,
      status: tickets.status,
      order: tickets.callOrder,
      officerName: officers.name,
      photoId: sql<
        number | null
      >`CASE WHEN ${officers.portrait} IS NULL THEN NULL ELSE ${officers.id} END`,
    })
    .from(tickets)
    .leftJoin(officers, eq(tickets.officerId, officers.id))
    .where(and(lte(tickets.day, day), isNotNull(tickets.calledAt)))
    .orderBy(
      desc(tickets.day),
      desc(tickets.callOrder),
      desc(tickets.calledAt),
      desc(inArray(tickets.status, ["called", "serving"])),
      desc(tickets.id),
    )
    .limit(limit);
}
export async function monitorState() {
  const day = today();
  const [lastCalled] = await recentCalls(day, 1);
  const active =
    lastCalled?.day === day &&
    (lastCalled.status === "serving" || lastCalled.status === "called");
  return {
    day,
    version: lastCalled?.order ?? 0,
    lastCalled: lastCalled ?? null,
    current: active ? lastCalled : null,
  };
}
export async function queueState() {
  const day = today(),
    onDay = eq(tickets.day, day);
  const [counts, current, waiting, skipped, lastCalled] = await Promise.all([
    db
      .select({ status: tickets.status, n: count() })
      .from(tickets)
      .where(onDay)
      .groupBy(tickets.status),
    db
      .select(queueFields)
      .from(tickets)
      .leftJoin(officers, eq(tickets.officerId, officers.id))
      .where(and(onDay, inArray(tickets.status, ["called", "serving"])))
      .limit(1),
    db
      .select(queueFields)
      .from(tickets)
      .leftJoin(officers, eq(tickets.officerId, officers.id))
      .where(and(onDay, eq(tickets.status, "waiting")))
      .orderBy(asc(tickets.number))
      .limit(100),
    db
      .select(queueFields)
      .from(tickets)
      .leftJoin(officers, eq(tickets.officerId, officers.id))
      .where(and(onDay, eq(tickets.status, "skipped")))
      .orderBy(desc(tickets.calledAt))
      .limit(100),
    recentCalls(day, 1),
  ]);
  return {
    day,
    counts: Object.fromEntries(counts.map((c) => [c.status, c.n])) as Record<
      string,
      number
    >,
    current: current[0] ?? null,
    lastCalled: lastCalled[0] ?? null,
    waiting,
    skipped,
  };
}
export type QueueState = Awaited<ReturnType<typeof queueState>>;
export type MonitorState = Awaited<ReturnType<typeof monitorState>>;

function storedPhoto(root: string, filename: string) {
  if (!/^[\w.-]+\.(png|jpe?g|webp)$/i.test(filename)) return null;
  const directory = path.resolve(root);
  const file = path.resolve(directory, filename);
  return file.startsWith(directory + path.sep) ? file : null;
}

export async function resetToday(requestedDay: string) {
  const day = today();
  if (requestedDay !== day)
    throw new HttpError(409, "Hari pelayanan berganti. Muat ulang halaman.");

  const result = await db.transaction(async (tx) => {
    await lockDay(tx, day);
    if (!wibNow().startsWith(day))
      throw new HttpError(409, "Hari pelayanan berganti. Muat ulang halaman.");

    const currentTickets = await tx
      .select({ kind: tickets.kind, visitId: tickets.visitId })
      .from(tickets)
      .where(eq(tickets.day, day))
      .for("update");
    const guestIds = currentTickets
      .filter((ticket) => ticket.kind === "guest" && ticket.visitId !== null)
      .map((ticket) => ticket.visitId!);
    const complaintIds = currentTickets
      .filter(
        (ticket) => ticket.kind === "complaint" && ticket.visitId !== null,
      )
      .map((ticket) => ticket.visitId!);
    const legacyPartnerIds = currentTickets
      .filter((ticket) => ticket.kind === "partner" && ticket.visitId !== null)
      .map((ticket) => ticket.visitId!);
    const tomorrow = new Date(Date.parse(day + "T00:00:00Z") + 86400000)
      .toISOString()
      .slice(0, 10);

    const [
      guestRecords,
      complaintRecords,
      legacyPartnerRecords,
      partnerRecords,
    ] = await Promise.all([
      guestIds.length
        ? tx
            .select({ photo: guests.photo })
            .from(guests)
            .where(inArray(guests.id, guestIds))
        : [],
      complaintIds.length
        ? tx
            .select({ photo: complaints.photo })
            .from(complaints)
            .where(inArray(complaints.id, complaintIds))
        : [],
      legacyPartnerIds.length
        ? tx
            .select({ photo: legacyPartnerVisits.photo })
            .from(legacyPartnerVisits)
            .where(inArray(legacyPartnerVisits.id, legacyPartnerIds))
        : [],
      tx
        .select({ photo: partnerVisitRecords.photo })
        .from(partnerVisitRecords)
        .where(
          and(
            gte(partnerVisitRecords.createdAt, day + " 00:00:00"),
            lt(partnerVisitRecords.createdAt, tomorrow + " 00:00:00"),
          ),
        )
        .for("update"),
    ]);

    const photos = [
      ...guestRecords.map((record) =>
        storedPhoto(
          process.env.GUEST_PHOTO_DIR ||
            "C:/xampp/htdocs/aplikasi-antrian-berbasis-web-master/sabuta/upload",
          record.photo,
        ),
      ),
      ...complaintRecords.map((record) =>
        storedPhoto(
          process.env.COMPLAINT_PHOTO_DIR || ".data/pengaduan",
          record.photo,
        ),
      ),
      ...legacyPartnerRecords.map((record) =>
        storedPhoto(
          process.env.PARTNER_PHOTO_DIR ||
            "C:/xampp/htdocs/aplikasi-antrian-berbasis-web-master/sakumit/upload",
          record.photo,
        ),
      ),
      ...partnerRecords.map((record) =>
        storedPhoto(
          process.env.SUMPING_PARTNER_PHOTO_DIR || ".data/mitra",
          record.photo,
        ),
      ),
    ].filter((file): file is string => file !== null);

    if (guestIds.length)
      await tx.delete(guests).where(inArray(guests.id, guestIds));
    if (complaintIds.length)
      await tx.delete(complaints).where(inArray(complaints.id, complaintIds));
    if (legacyPartnerIds.length)
      await tx
        .delete(legacyPartnerVisits)
        .where(inArray(legacyPartnerVisits.id, legacyPartnerIds));
    await tx
      .delete(partnerVisitRecords)
      .where(
        and(
          gte(partnerVisitRecords.createdAt, day + " 00:00:00"),
          lt(partnerVisitRecords.createdAt, tomorrow + " 00:00:00"),
        ),
      );
    await tx.delete(tickets).where(eq(tickets.day, day));
    await tx.delete(days).where(eq(days.day, day));
    return { day, photos, tickets: currentTickets.length };
  });

  await Promise.allSettled(result.photos.map((file) => unlink(file)));
  return { day: result.day, deletedTickets: result.tickets };
}

async function closeService(
  tx: Transaction,
  active: typeof tickets.$inferSelect,
  status: "done" | "skipped",
  stamp: string,
) {
  await tx
    .update(tickets)
    .set({
      status,
      closedAt: stamp,
      servingAt: null,
      serviceSeconds: active.servingAt
        ? sql`COALESCE(${tickets.serviceSeconds},0) + GREATEST(0,TIMESTAMPDIFF(SECOND,${active.servingAt},${stamp}))`
        : active.serviceSeconds,
    })
    .where(eq(tickets.id, active.id));
}

export async function changeQueue(input: z.output<typeof actionInput>) {
  return db.transaction(async (tx) => {
    const day = today(),
      onDay = eq(tickets.day, day);
    if (input.day !== day)
      throw new HttpError(409, "Hari pelayanan berganti. Muat ulang antrean.");
    const counter = await lockDay(tx, day);
    const stamp = wibNow();
    if (!stamp.startsWith(day))
      throw new HttpError(409, "Hari pelayanan berganti. Muat ulang antrean.");
    const [active] = await tx
      .select()
      .from(tickets)
      .where(and(onDay, inArray(tickets.status, ["called", "serving"])))
      .for("update");
    const conflict = () =>
      new HttpError(
        409,
        "Status antrean sudah berubah. Periksa antrean terkini.",
      );
    const { action, ticketId } = input;
    if (action === "next" || action === "restore") {
      if ((active?.id ?? null) !== (input.currentId ?? null)) throw conflict();
      const [next] = await tx
        .select()
        .from(tickets)
        .where(
          and(
            onDay,
            action === "next"
              ? eq(tickets.status, "waiting")
              : and(eq(tickets.status, "skipped"), eq(tickets.id, ticketId)),
          ),
        )
        .orderBy(asc(tickets.number))
        .limit(1)
        .for("update");
      if (!next || next.id !== ticketId) throw conflict();
      if (active) await closeService(tx, active, "done", stamp);
    } else {
      if (
        !active ||
        active.id !== ticketId ||
        active.id !== (input.currentId ?? null)
      )
        throw conflict();
      if (action === "skip" || action === "finish") {
        await closeService(
          tx,
          active,
          action === "finish" ? "done" : "skipped",
          stamp,
        );
        return { ok: true };
      }
    }
    const order = counter.callVersion + 1;
    await tx.update(days).set({ callVersion: order }).where(eq(days.day, day));
    await tx
      .update(tickets)
      .set({
        status: "serving",
        calledAt: stamp,
        callOrder: order,
        closedAt: null,
        firstCalledAt: action === "next" ? stamp : undefined,
        servingAt: action === "recall" ? (active.servingAt ?? stamp) : stamp,
      })
      .where(eq(tickets.id, ticketId));
    return { ok: true };
  });
}
