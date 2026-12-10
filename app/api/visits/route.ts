import { issueTicket } from "@/lib/queue";
import { printIssuedTicket } from "@/lib/print-queue";
import { visitInput } from "@/lib/domain";
import { respond, jsonBody } from "@/lib/http";

export const POST = (req: Request) => respond(async () => {
  const visit = visitInput.parse(await jsonBody(req));
  const ticket = await issueTicket(visit);
  const submitted = await printIssuedTicket(visit.requestKey);
  return { ...ticket, submitted };
});
