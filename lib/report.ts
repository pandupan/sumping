import { and, asc, between, count, desc, eq, like, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db";
import { tickets, complaints } from "./schema";
import { guests } from "./legacy";
import {
  code,
  periodBounds,
  statusLabel,
  today,
  type QueueStatus,
} from "./domain";

const paramsSchema = z.object({
  period: z
    .enum(["day", "week", "month", "quarter", "semester", "all"])
    .default("day"),
  anchor: z.iso.date().default(() => today()),
  q: z.string().trim().max(100).default(""),
  page: z.coerce.number().int().min(1).max(1000000).default(1),
});
export function reportParams(url: URL) {
  return paramsSchema.parse(Object.fromEntries(url.searchParams));
}
type Params = z.output<typeof paramsSchema>;
function filter(p: Params) {
  const range = periodBounds(p.period, p.anchor),
    term = "%" + p.q.replace(/[\\%_]/g, "\\$&") + "%";
  const number = /^A0*(\d+)$/i.exec(p.q);
  return and(
    range ? between(tickets.day, range.start, range.end) : undefined,
    p.q
      ? or(
          like(tickets.name, term),
          like(tickets.serviceName, term),
          like(tickets.purpose, term),
          number ? eq(tickets.number, Number(number[1])) : undefined,
        )
      : undefined,
  );
}
function effectiveStatus(day: string) {
  return sql<QueueStatus>`CASE
    WHEN ${tickets.day} < ${day} AND ${tickets.status}='serving' AND ${tickets.callOrder} IS NOT NULL THEN 'done'
    WHEN ${tickets.day} < ${day} AND ${tickets.status} IN ('waiting','called','serving') THEN 'expired'
    ELSE ${tickets.status} END`;
}
const pageSize = 15;
const waitSeconds = sql<
  number | null
>`TIMESTAMPDIFF(SECOND,${tickets.createdAt},${tickets.firstCalledAt})`;
function reportRows(
  reader: Pick<typeof db, "select">,
  p: Params,
  offset: number,
  limit: number,
  day: string,
) {
  return reader
    .select({
      id: tickets.id,
      day: tickets.day,
      number: tickets.number,
      name: tickets.name,
      serviceName: tickets.serviceName,
      purpose: tickets.purpose,
      waitSeconds,
      serviceSeconds: sql<
        number | null
      >`CASE WHEN ${tickets.status} IN ('done','skipped') THEN ${tickets.serviceSeconds} END`,
      institution: guests.institution,
      status: effectiveStatus(day),
      createdAt: tickets.createdAt,
      calledAt: tickets.calledAt,
      detail: complaints.detail,
      phone: complaints.phone,
      email: complaints.email,
    })
    .from(tickets)
    .leftJoin(
      complaints,
      and(eq(tickets.kind, "complaint"), eq(tickets.visitId, complaints.id)),
    )
    .leftJoin(
      guests,
      and(eq(tickets.kind, "guest"), eq(tickets.visitId, guests.id)),
    )
    .where(filter(p))
    .orderBy(desc(tickets.day), desc(tickets.number))
    .limit(limit)
    .offset(offset);
}
export async function report(p: Params) {
  const on = filter(p),
    currentDay = today(),
    status = effectiveStatus(currentDay);
  const bucket =
    p.period === "day"
      ? sql<string>`DATE_FORMAT(${tickets.createdAt}, '%H:00')`
      : ["all", "semester", "quarter"].includes(p.period)
        ? sql<string>`DATE_FORMAT(${tickets.day}, '%Y-%m')`
        : sql<string>`DATE_FORMAT(${tickets.day}, '%Y-%m-%d')`;
  return db.transaction(
    async (tx) => {
      const counts = await tx
        .select({ status, n: count() })
        .from(tickets)
        .where(on)
        .groupBy(status);
      const trend = await tx
        .select({ label: bucket, total: count() })
        .from(tickets)
        .where(on)
        .groupBy(bucket)
        .orderBy(asc(bucket));
      const [times] = await tx
        .select({
          wait: sql<string | null>`AVG(${waitSeconds})`,
          serve: sql<
            string | null
          >`AVG(CASE WHEN ${tickets.status}='done' THEN ${tickets.serviceSeconds} END)`,
        })
        .from(tickets)
        .where(on);
      const byService = await tx
        .select({ label: tickets.serviceName, total: count() })
        .from(tickets)
        .where(on)
        .groupBy(tickets.serviceName)
        .orderBy(desc(count()));
      const byInstitution = await tx
        .select({ label: guests.institution, total: count() })
        .from(tickets)
        .innerJoin(
          guests,
          and(eq(tickets.kind, "guest"), eq(tickets.visitId, guests.id)),
        )
        .where(on)
        .groupBy(guests.institution)
        .orderBy(desc(count()));
      const hour = sql<string>`DATE_FORMAT(${tickets.createdAt},'%H:00')`;
      const byHour = await tx
        .select({ label: hour, total: count() })
        .from(tickets)
        .where(on)
        .groupBy(hour)
        .orderBy(asc(hour));
      const range = periodBounds(p.period, p.anchor);
      let previous: number | null = null;
      if (range) {
        const end = new Date(Date.parse(range.start + "T12:00:00Z") - 86400000)
          .toISOString()
          .slice(0, 10);
        const [row] = await tx
          .select({ n: count() })
          .from(tickets)
          .where(filter({ ...p, anchor: end }));
        previous = row.n;
      }
      const total = counts.reduce((n, row) => n + row.n, 0),
        pages = Math.max(1, Math.ceil(total / pageSize)),
        page = Math.min(p.page, pages);
      const rows = await reportRows(
        tx,
        p,
        (page - 1) * pageSize,
        pageSize,
        currentDay,
      );
      return {
        range,
        counts: Object.fromEntries(
          counts.map((c) => [c.status, c.n]),
        ) as Record<string, number>,
        total,
        pages,
        page,
        rows,
        trend,
        previous,
        wait: times.wait === null ? null : Number(times.wait),
        serve: times.serve === null ? null : Number(times.serve),
        byService,
        byInstitution,
        byHour,
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
export type Report = Awaited<ReturnType<typeof report>>;
export function printableRows(p: Params) {
  return reportRows(db, p, 0, 2147483647, today());
}
export async function exportReport(p: Params) {
  const day = today();
  const csv = (cells: (string | null)[]) =>
    cells
      .map((value) => {
        let text = value ?? "";
        if (/^[\s]*[=+@-]|^[\t\r]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      })
      .join(",") + "\r\n";
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        controller.enqueue(
          encoder.encode(
            "\uFEFF" +
              csv([
                "Tanggal",
                "Nomor",
                "Nama",
                "Layanan",
                "Keperluan",
                "Waktu daftar (WIB)",
                "Waktu panggil (WIB)",
                "Status",
                "Instansi",
                "Durasi tunggu (detik)",
                "Durasi layanan (detik)",
              ]),
          ),
        );
        await db.transaction(
          async (tx) => {
            for (let offset = 0; ; offset += 500) {
              const rows = await reportRows(tx, p, offset, 500, day);
              controller.enqueue(
                encoder.encode(
                  rows
                    .map((r) =>
                      csv([
                        r.day,
                        code(r.number),
                        r.name,
                        r.serviceName,
                        r.purpose,
                        r.createdAt,
                        r.calledAt,
                        statusLabel[r.status],
                        r.institution,
                        r.waitSeconds?.toString() ?? null,
                        r.serviceSeconds?.toString() ?? null,
                      ]),
                    )
                    .join(""),
                ),
              );
              if (rows.length < 500) break;
            }
          },
          { isolationLevel: "repeatable read", accessMode: "read only" },
        );
        controller.close();
      } catch (error) {
        controller.error(error);
      }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition":
        'attachment; filename="sumping-' + p.period + "-" + p.anchor + '.csv"',
      "Cache-Control": "no-store",
    },
  });
}
