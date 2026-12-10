import { ZodError } from "zod";
import { connection } from "next/server";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function jsonBody(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    throw new HttpError(415, "Gunakan formulir Sumping.");
  if (Number(req.headers.get("content-length")) > 1600000)
    throw new HttpError(413, "Ukuran foto terlalu besar.");
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Data formulir tidak dapat dibaca.");
  }
}
export async function respond(run: () => Promise<unknown>) {
  await connection();
  try {
    const data = await run();
    return data instanceof Response
      ? data
      : Response.json(data, {
          headers: { "Cache-Control": "no-store, private" },
        });
  } catch (e) {
    const invalid = e instanceof ZodError ? e.issues[0] : null;
    const status = e instanceof HttpError ? e.status : invalid ? 422 : 500;
    if (status === 500)
      console.error(
        "Sumping:",
        e instanceof Error
          ? (e.cause as { code?: string })?.code || e.name
          : "kesalahan server",
      );
    const message =
      e instanceof HttpError
        ? e.message
        : invalid
          ? invalid.message
          : "Permintaan belum tersimpan atau data belum tersedia. Periksa koneksi server lalu coba lagi.";
    return Response.json(
      { message, field: invalid?.path[0] },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }
}
