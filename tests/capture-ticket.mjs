import path from "node:path";
import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { json } from "node:stream/consumers";
import { renderTicket, encodeTicket } from "../scripts/ticket-layout.mjs";

const ticket = await json(process.stdin);
const folder = process.env.SUMPING_QA_PRINT_DIR;
const marker = path.join(folder, "failed-once");
if (ticket.code === "A-002" && !existsSync(marker)) {
  await writeFile(marker, "");
  throw new Error("Printer uji terputus");
}
await writeFile(
  path.join(folder, ticket.code + ".bin"),
  encodeTicket(await renderTicket(ticket)),
  { flag: "wx" },
);
