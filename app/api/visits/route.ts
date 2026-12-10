import { issueTicket } from "@/lib/queue";
import { visitInput } from "@/lib/domain";
import { respond, jsonBody } from "@/lib/http";
export const POST = (req: Request) =>
  respond(async () => issueTicket(visitInput.parse(await jsonBody(req))));
