export async function printLocalTicket(requestKey: string) {
  let response: Response;
  try {
    response = await fetch("http://127.0.0.1:17380/print", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestKey }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError")
      throw new Error("Status cetak belum diterima. Periksa printer sebelum mencoba lagi.");
    throw new Error("Penghubung printer loket tidak dapat dijangkau. Periksa penghubung, alamat SUMPING_WEB_ORIGIN pada .env, dan izin jaringan lokal di browser.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data?.submitted !== true)
    throw new Error(data?.message || "Printer loket belum menerima tiket.");
  return { submitted: true };
}
