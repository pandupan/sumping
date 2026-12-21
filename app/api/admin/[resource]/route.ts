import { and, asc, eq, notInArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { listAssignments, saveAssignment } from "@/lib/officers";
import { assignments, services } from "@/lib/schema";
import { adminSession } from "@/lib/auth";
import { actionInput, serviceInput } from "@/lib/domain";
import { HttpError, jsonBody, respond } from "@/lib/http";
import { changeQueue, queueState, resetToday } from "@/lib/queue";
import { report, exportReport, reportParams } from "@/lib/report";

type Context = { params: Promise<{ resource: string }> };
async function authorize(req: Request, ctx: Context) {
  if (!(await adminSession(req.headers)))
    throw new HttpError(401, "Masuk kembali sebagai admin.");
  if (
    req.method !== "GET" &&
    req.headers.get("origin") &&
    new URL(req.headers.get("origin")!).host !== req.headers.get("host")
  )
    throw new HttpError(403, "Asal permintaan tidak sesuai.");
  return (await ctx.params).resource;
}
export const GET = (req: Request, ctx: Context) =>
  respond(async () => {
    const resource = await authorize(req, ctx);
    if (resource === "officers") return listAssignments();
    if (resource === "queue") return queueState();
    if (resource === "services")
      return db.select().from(services).orderBy(asc(services.id));
    if (resource === "report" || resource === "export") {
      const params = reportParams(new URL(req.url));
      return resource === "report" ? report(params) : exportReport(params);
    }
    throw new HttpError(404, "Halaman tidak ditemukan.");
  });
export const POST = (req: Request, ctx: Context) =>
  respond(async () => {
    const resource = await authorize(req, ctx),
      body = await jsonBody(req);
    if (resource === "officers") return saveAssignment(body);
    if (resource === "queue") return changeQueue(actionInput.parse(body));
    if (resource === "reset") {
      const data = z
        .object({
          day: z.iso.date(),
          confirm: z.literal("reset-hari-ini"),
        })
        .parse(body);
      return resetToday(data.day);
    }
    if (resource === "services") {
      const data = serviceInput.parse(body);
      if (body.id !== undefined) {
        const id = z.number().int().positive().parse(body.id);
        const [item] = await db
          .select()
          .from(services)
          .where(eq(services.id, id));
        if (!item) throw new HttpError(404, "Layanan tidak ditemukan.");
        if (item.kind !== data.kind)
          throw new HttpError(
            422,
            "Jenis formulir layanan yang sudah dibuat harus tetap sama.",
          );
        await db.transaction(async (tx) => {
          await tx.update(services).set(data).where(eq(services.id, id));
          await tx
            .delete(assignments)
            .where(
              and(
                eq(assignments.serviceId, id),
                notInArray(assignments.purpose, [...data.purposes, "Lainnya"]),
              ),
            );
        });
      } else await db.insert(services).values(data);
      return { ok: true };
    }
    throw new HttpError(404, "Halaman tidak ditemukan.");
  });
