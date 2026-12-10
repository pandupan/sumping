import { execFile } from "node:child_process";
import path from "node:path";
import { code, ticketTime, type Receipt } from "./domain";

export function dispatchTicket(ticket: Receipt) {
  const script = path.join(process.cwd(), "scripts", "print-ticket.py");
  return new Promise<void>((resolve, reject) => {
    const child = execFile(/* turbopackIgnore: true */ process.env.SUMPING_PYTHON || "python", [script], {
      windowsHide: true, timeout: 30000,
    }, (error) => error ? reject(error) : resolve());
    child.stdin?.on("error", reject);
    child.stdin?.end(JSON.stringify({
      code: code(ticket.number),
      time: ticketTime(ticket.createdAt),
      name: ticket.officerName ?? "Belum ditugaskan",
    }));
  });
}

