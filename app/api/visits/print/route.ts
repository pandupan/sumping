import { z } from "zod";
import { printIssuedTicket } from "@/lib/print-queue";
import { respond, jsonBody } from "@/lib/http";

export const POST = (req: Request) => respond(async () => {
  const { requestKey } = z.object({ requestKey: z.uuid() }).parse(await jsonBody(req));
  return { submitted: await printIssuedTicket(requestKey, true) };
});
