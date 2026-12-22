import { z } from "zod";
import { lookupReceipt } from "@/lib/queue";
import { code, ticketTime } from "@/lib/domain";
import { HttpError, respond, jsonBody } from "@/lib/http";
import { encodeTicket, renderTicket } from "@/scripts/ticket-layout.mjs";

export const POST = (req: Request) => respond(async () => {
  const { requestKey } = z.object({ requestKey: z.uuid() }).parse(await jsonBody(req));
  const [ticket] = await lookupReceipt(requestKey);
  if (!ticket) throw new HttpError(404, "Tiket tidak ditemukan.");

  // Server menyiapkan format RAW. Pengiriman ke Windows dilakukan di loket.
  const number = code(ticket.number);
  const bytes = encodeTicket(await renderTicket({
    code: number,
    time: ticketTime(ticket.createdAt),
    name: ticket.officerName ?? "Belum ditugaskan",
  }));
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Cache-Control": "no-store",
      "X-Ticket-Number": number,
    },
  });
});
