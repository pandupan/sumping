import { z } from "zod";
import { thumbnail } from "@/lib/history";
import { respond } from "@/lib/http";
export const GET = (req: Request) =>
  respond(async () => {
    const p = z
      .object({
        kind: z.enum(["guest", "partner"]),
        id: z.coerce.number().int().positive(),
        source: z.enum(["legacy", "sumping"]).optional(),
      })
      .parse(Object.fromEntries(new URL(req.url).searchParams));
    return thumbnail(p.kind, p.id, p.source);
  });
