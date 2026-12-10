import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { officers } from "@/lib/schema";
import { HttpError, respond } from "@/lib/http";

export const GET = (req: Request) => respond(async () => {
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, "Foto tidak ditemukan.");
  const [row] = await db.select({ photo: officers.portrait }).from(officers).where(eq(officers.id, id));
  if (!row?.photo) throw new HttpError(404, "Foto tidak ditemukan.");
  return new Response(new Uint8Array(Buffer.from(row.photo, "base64")), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400, immutable" },
  });
});
