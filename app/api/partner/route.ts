import { identifyPartner } from "@/lib/queue";
import { nikInput } from "@/lib/domain";
import { respond, jsonBody } from "@/lib/http";
export const POST = (req: Request) =>
  respond(async () =>
    identifyPartner(nikInput.parse((await jsonBody(req))?.nik)),
  );
