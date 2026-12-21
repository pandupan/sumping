import { registerVisit } from "@/lib/queue";
import { printIssuedTicket } from "@/lib/print-queue";
import { visitInput } from "@/lib/domain";
import { respond, jsonBody } from "@/lib/http";

export const POST = (req: Request) =>
  respond(async () => {
    const visit = visitInput.parse(await jsonBody(req));
    const result = await registerVisit(visit);
    if (!result.queued) return result;
    const submitted = await printIssuedTicket(visit.requestKey);
    return { ...result, submitted };
  });
