import { createServer } from "node:http";
import { json } from "node:stream/consumers";

const host = "127.0.0.1";
const port = 17380;
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

export function createPrinterBridge(origin, print) {
  return createServer(async (req, res) => {
    function send(status, body) {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    }

    // Hanya halaman Sumping yang dikonfigurasi boleh meminta cetak.
    if (
      req.headers.host !== `${host}:${req.socket.localPort}` ||
      req.headers.origin !== origin
    ) {
      return send(403, { message: "Alamat web Sumping tidak cocok dengan konfigurasi loket." });
    }
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Cache-Control", "no-store");
    if (req.url !== "/print") return send(404, { message: "Rute tidak tersedia." });
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "POST");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.setHeader("Access-Control-Allow-Private-Network", "true");
      res.writeHead(204).end();
      return;
    }
    if (req.method !== "POST") return send(405, { message: "Gunakan tombol Print." });
    const size = Number(req.headers["content-length"]);
    if (req.headers["content-type"] !== "application/json" || !(size > 0 && size <= 256)) {
      return send(400, { message: "Permintaan cetak tidak valid." });
    }

    const payload = await json(req).catch(() => null);
    if (typeof payload?.requestKey !== "string" || !uuid.test(payload.requestKey)) {
      return send(400, { message: "Kunci tiket tidak valid." });
    }

    // Ambil tiket asli dari server tetap. Browser hanya mengirim kunci tiket.
    let bytes, number;
    try {
      const ticket = await fetch(new URL("/api/visits/print-data", origin), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestKey: payload.requestKey }),
        redirect: "error",
        signal: AbortSignal.timeout(15000),
      });
      if (ticket.status === 404) return send(404, { message: "Tiket tidak ditemukan di server." });
      number = ticket.headers.get("X-Ticket-Number");
      if (
        !ticket.ok ||
        ticket.headers.get("Content-Type") !== "application/octet-stream" ||
        !/^A-\d{3,}$/.test(number ?? "")
      ) {
        throw new Error(`Respons tiket tidak valid (HTTP ${ticket.status}).`);
      }
      bytes = Buffer.from(await ticket.arrayBuffer());
      if (!bytes.length) throw new Error("Data cetak kosong.");
    } catch (error) {
      console.error("Ambil tiket:", error.message);
      return send(502, { message: "Penghubung loket gagal mengambil data cetak dari server Sumping." });
    }
    try {
      const jobId = await print(number, bytes);
      return send(200, { submitted: true, jobId });
    } catch (error) {
      console.error("Printer USB:", error.message);
      return send(503, { message: error.message });
    }
  });
}

if (import.meta.main) {
  try {
    const url = new URL(process.env.SUMPING_WEB_ORIGIN ?? "");
    const printer = process.env.SUMPING_PRINTER_NAME?.trim();
    if (!["http:", "https:"].includes(url.protocol) || url.href !== url.origin + "/" || !printer) {
      throw new Error("Di .env, isi SUMPING_WEB_ORIGIN dengan alamat server (tanpa path) dan SUMPING_PRINTER_NAME dengan nama antrean Windows.");
    }
    const { submitRaw } = await import("./windows-printer.mjs").catch((error) => {
      if (error.code === "ERR_MODULE_NOT_FOUND" && error.message.includes("koffi"))
        throw new Error("Koffi belum terpasang. Jalankan npm ci --include=optional di folder Sumping.");
      throw error;
    });
    const bridge = createPrinterBridge(url.origin, (number, bytes) =>
      submitRaw(printer, "Sumping " + number, bytes),
    );
    bridge.on("error", (error) => {
      console.error("Penghubung printer:", error.message);
      process.exitCode = 1;
    });
    bridge.listen(port, host, () => {
      console.log(`Printer lokal: ${printer} | Sumping: ${url.origin} | http://${host}:${port}`);
    });
  } catch (error) {
    const message = error.code === "ERR_INVALID_URL"
      ? "Isi SUMPING_WEB_ORIGIN di .env dengan alamat server Sumping."
      : error.message;
    console.error("Penghubung printer:", message);
    process.exitCode = 1;
  }
}
