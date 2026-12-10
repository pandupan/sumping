import { and, eq } from "drizzle-orm";
import { db } from "./db";
import { HttpError } from "./http";
import { receiptFields } from "./queue";
import { officers, tickets } from "./schema";
import { dispatchTicket } from "./ticket-printer";

export async function printIssuedTicket(requestKey: string, retry = false) {
  const match = eq(tickets.requestKey, requestKey);
  // Persist the claim before touching the spooler. A replay after a crash must
  // wait for an explicit retry if Windows may already have accepted the job.
  const [claim] = await db.update(tickets).set({ printState: "claimed" })
    .where(and(match, eq(tickets.printState, "ready")));
  return db.transaction(async (tx) => {
    const [ticket] = await tx.select({ ...receiptFields, state: tickets.printState })
      .from(tickets).leftJoin(officers, eq(tickets.officerId, officers.id))
      .where(match).for("update");
    if (!ticket) throw new HttpError(404, "Tiket tidak ditemukan.");
    if (ticket.state === "submitted") return true;
    if (!claim.affectedRows && !retry) return false;
    try {
      await dispatchTicket(ticket);
    } catch (error) {
      console.error("Pengiriman tiket ke printer:", error instanceof Error ? error.message : error);
      return false;
    }
    await tx.update(tickets).set({ printState: "submitted" }).where(match);
    return true;
  });
}
