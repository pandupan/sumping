import { renderTicket, encodeTicket } from "./ticket-layout.mjs";
import { submitRaw } from "./windows-printer.mjs";
import { json } from "node:stream/consumers";

const ticket = await json(process.stdin);
const bytes = encodeTicket(await renderTicket(ticket));
submitRaw(
  process.env.SUMPING_PRINTER_NAME || "Xprinter XP-58",
  "Sumping " + ticket.code,
  bytes,
);
