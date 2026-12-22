import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { copyFile, mkdtemp, mkdir, readdir, rm } from "node:fs/promises";
import { createServer } from "node:net";
import os from "node:os";
import path from "node:path";
import { chromium, expect } from "@playwright/test";
import mysql from "mysql2/promise";
import { createPrinterBridge } from "../scripts/loket-printer.mjs";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = new URL(
  process.env.DATABASE_URL || "mysql://root@127.0.0.1:3306/sumping",
);
const source = process.env.LEGACY_DATABASE || "3278_sabuta";
url.pathname = "/";
const sql = await mysql.createConnection(url.href);
const tag = "sumping_qa_" + randomBytes(6).toString("hex"),
  app = tag + "_app",
  legacy = tag + "_legacy";
const created = [],
  folder = await mkdtemp(path.join(os.tmpdir(), "sumping-flow-")),
  printers = [],
  printed = [[], []];
const { promise: firstPrintMayFinish, resolve: finishFirstPrint } =
  Promise.withResolvers();
let server,
  browser,
  logs = "";
const quote = (name) => sql.escapeId(name);
async function query(statement, args = []) {
  return (await sql.execute(statement, args))[0];
}
async function unusedPort(host) {
  const listener = createServer();
  await new Promise((r) => listener.listen(0, host, r));
  const port = listener.address().port;
  await new Promise((r) => listener.close(r));
  return port;
}
async function screenshot(page, filename) {
  if (!process.env.SUMPING_QA_SCREENSHOTS) return;
  await mkdir(process.env.SUMPING_QA_SCREENSHOTS, { recursive: true });
  await page.screenshot({
    path: path.join(process.env.SUMPING_QA_SCREENSHOTS, filename + ".png"),
    fullPage: true,
  });
}
try {
  for (const name of [app, legacy]) {
    await sql.query(
      "CREATE DATABASE " +
        quote(name) +
        " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
    created.push(name);
  }
  for (const table of ["tamu", "mitra", "kunjungan_mitra"]) {
    await sql.query(
      "CREATE TABLE " +
        quote(legacy) +
        "." +
        quote(table) +
        " LIKE " +
        quote(source) +
        "." +
        quote(table),
    );
  }
  await query(
    "INSERT INTO " +
      quote(legacy) +
      ".mitra(nik,nama,alamat,nohp,email) VALUES (?,?,?,?,?)",
    [
      "0000000000000001",
      "Mitra Simulasi",
      "Alamat simulasi",
      "080000000002",
      "mitra@example.invalid",
    ],
  );
  const isolated = new URL(url);
  isolated.pathname = "/" + app;
  const env = {
    ...process.env,
    SUMPING_ADMIN_PASSWORD: "admin",
    DATABASE_URL: isolated.href,
    LEGACY_DATABASE: legacy,
    GUEST_PHOTO_DIR: path.join(folder, "guest"),
    PARTNER_PHOTO_DIR: path.join(folder, "partner"),
    SUMPING_PARTNER_PHOTO_DIR: path.join(folder, "partner"),
    COMPLAINT_PHOTO_DIR: path.join(folder, "complaint"),
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  };
  execFileSync(process.execPath, ["--import", "tsx", "scripts/setup.ts"], {
    env,
    stdio: "pipe",
  });
  await query(
    "INSERT INTO " +
      quote(app) +
      ".queue_day(day,last_number) VALUES ('2001-01-01',87)",
  );
  await query(
    "INSERT INTO " +
      quote(app) +
      ".ticket(request_key,day,number,service_id,service_name,kind,name,purpose,created_at) VALUES (?, '2001-01-01',87,1,'Arsip','guest','Data simulasi','Arsip','2001-01-01 08:00:00')",
    [randomUUID()],
  );
  const serverHost = process.env.SUMPING_QA_HOST || "127.0.0.1";
  const port = await unusedPort(serverHost),
    origin = `http://${serverHost}:${port}`;
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-p",
      String(port),
      "-H",
      serverHost,
    ],
    { env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (d) => {
      logs = (logs + d).slice(-6000);
    });
  let ready = false;
  for (let i = 0; i < 90; i++) {
    try {
      const response = await fetch(origin + "/api/services");
      if (response.ok) {
        ready = true;
        break;
      }
    } catch {}
    if (server.exitCode !== null) break;
    await new Promise((r) => setTimeout(r, 300));
  }
  assert.ok(ready, "Server uji gagal dimulai");
  assert.equal((await fetch(origin + "/api/admin/queue")).status, 401);
  let disconnected = true;
  for (const [index, jobs] of printed.entries()) {
    const printer = createPrinterBridge(origin, async (number, bytes) => {
      if (index === 0 && disconnected) {
        disconnected = false;
        await firstPrintMayFinish;
        throw new Error("Printer uji terputus");
      }
      assert.deepEqual([...bytes.subarray(0, 2)], [27, 64]);
      jobs.push(number);
      writeFileSync(path.join(folder, number + ".bin"), bytes);
      return jobs.length;
    });
    printers.push(printer);
    await new Promise((resolve) => printer.listen(0, "127.0.0.1", resolve));
  }
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
      "--autoplay-policy=no-user-gesture-required",
      ...(serverHost === "127.0.0.1" ? [] : [
        `--unsafely-treat-insecure-origin-as-secure=${origin}`,
      ]),
    ],
  });
  const opts = {
    baseURL: origin,
    colorScheme: "dark",
    viewport: { width: 1440, height: 960 },
    permissions: serverHost === "127.0.0.1"
      ? ["camera"]
      : ["camera", "local-network-access"],
  };
  const [ctx1, ctx2, adminCtx, monitorCtx] = await Promise.all(
    [1, 2, 3, 4].map(() => browser.newContext(opts)),
  );
  const [guest, partner, admin, monitor] = await Promise.all(
    [ctx1, ctx2, adminCtx, monitorCtx].map((ctx) => ctx.newPage()),
  );
  const errors = [];
  for (const page of [guest, partner, admin, monitor])
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error("Kesalahan halaman:", e.message);
    });
  for (const [index, ctx] of [ctx1, ctx2].entries()) {
    const printerUrl = `http://127.0.0.1:${printers[index].address().port}/print`;
    await ctx.addInitScript((printerUrl) => {
      const fetchPage = window.fetch.bind(window);
      window.fetch = (input, init) =>
        fetchPage(input === "http://127.0.0.1:17380/print" ? printerUrl : input, init);
      window.print = () => {
        window.qaPrinted = (window.qaPrinted || 0) + 1;
      };
    }, printerUrl);
  }
  await monitor.route("https://www.youtube.com/iframe_api", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    window.qaVolume = 63; window.YT = { Player: class {
      constructor(el, options){window.qaVideo=options.videoId;setTimeout(()=>options.events.onReady({target:this}),0)}
      mute(){} unMute(){} playVideo(){} destroy(){} getVolume(){return window.qaVolume}
      setVolume(n){window.qaVolume=n;(window.qaVolumes ||= []).push(n)}
    }}; window.onYouTubeIframeAPIReady();`,
    }),
  );
  await Promise.all([
    guest.goto("/"),
    partner.goto("/loket"),
    admin.goto("/admin"),
    monitor.goto("/monitor"),
  ]);
  await expect(
    guest.getByRole("heading", { name: /Wilujeng Sumping/ }),
  ).toBeVisible();
  const background = (page, selector) =>
    page
      .locator(selector).filter({ visible: true })
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  const themeButton = (page) =>
    page.getByRole("button", { name: "Ganti tema terang atau gelap" });
  assert.equal(await background(guest, ".site-header"), "rgb(255, 255, 255)");
  await guest.evaluate(() => document.fonts.load("500 16px Inter"));
  assert.equal(
    await guest.evaluate(() =>
      Array.from(document.fonts).some(
        (f) => f.family === "Inter" && f.status === "loaded",
      ),
    ),
    true,
  );
  await screenshot(guest, "beranda");
  await guest.evaluate(() =>
    window.scrollTo({ top: 850, behavior: "instant" }),
  );
  assert.equal(
    Math.round((await guest.locator("header:visible").boundingBox()).y),
    0,
  );
  await guest.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(guest.locator("main section")).toHaveCount(1);
  await expect(guest.locator(".welcome-cta")).toBeVisible();
  await expect(guest.locator(".welcome-book-card")).toBeVisible();
  await expect(guest.locator(".sumping-welcome img")).toHaveCount(0);
  await expect(guest.locator(".footer-main")).toBeVisible();
  await expect(guest.locator(".footer-social a")).toHaveCount(4);
  await expect(guest.getByText("Government Public Relation")).toHaveCount(0);
  await guest
    .getByRole("button", { name: "Ganti tema terang atau gelap" })
    .click();
  await guest.reload();
  assert.equal(
    await guest.locator("html").evaluate((e) => e.classList.contains("dark")),
    true,
  );
  assert.notEqual(
    await background(guest, ".site-header"),
    "rgb(255, 255, 255)",
  );
  await screenshot(guest, "beranda-gelap");
  await guest
    .getByRole("button", { name: "Ganti tema terang atau gelap" })
    .click();
  await guest.setViewportSize({ width: 390, height: 844 });
  await screenshot(guest, "beranda-mobile");
  assert.equal(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await guest.setViewportSize(opts.viewport);
  await guest.getByRole("link", { name: "Mulai isi Buku Tamu" }).click();
  await expect(guest.getByRole("heading", { name: "Buku Tamu" })).toBeVisible();
  assert.equal(await background(guest, ".site-footer"), "rgb(255, 255, 255)");
  await expect(guest.locator('input[type="file"]')).toHaveCount(0);
  await expect(
    admin.getByRole("heading", { name: "Masuk admin" }),
  ).toBeVisible();
  await admin.getByLabel("Nama pengguna").fill("admin");
  await admin.getByLabel("Kata sandi", { exact: true }).fill("admin");
  const authResponse = admin.waitForResponse((r) =>
    r.url().includes("/sign-in/email"),
  );
  await admin.getByRole("button", { name: "Masuk", exact: true }).click();
  const authResult = await authResponse;
  assert.equal(
    authResult.status(),
    200,
    "Login gagal: " +
      (authResult.status() === 200 ? "" : await authResult.text()),
  );
  const sessionHeader = (await authResult.headerValues("set-cookie")).find(
    (header) => /better-auth\.session_token=/.test(header),
  );
  assert.ok(sessionHeader, "Respons login tidak membawa cookie sesi.");
  assert.ok(
    (await adminCtx.cookies()).some((cookie) => cookie.name.endsWith(".session_token")),
    "Cookie sesi ditolak browser. Secure=" + /;\s*Secure(?:;|$)/i.test(sessionHeader),
  );
  await expect(
    admin.getByRole("heading", { name: "Panggil antrean", exact: true }),
  ).toBeVisible();
  await expect(
    admin.getByRole("button", { name: /Mulai layani|Selesaikan/ }),
  ).toHaveCount(0);
  const signedIn = await adminCtx.newPage();
  await signedIn.goto("/");
  await expect(
    signedIn.getByRole("link", { name: "Profil administrator" }),
  ).toBeVisible();
  await signedIn.close();
  await admin.getByRole("link", { name: "Petugas pelayanan" }).click();
  await admin
    .getByRole("button", {
      name: "Atur petugas untuk Konsultasi Statistik",
      exact: true,
    })
    .click();
  await admin.getByLabel("Nama petugas").fill("Petugas Simulasi");
  await admin
    .getByLabel("Foto petugas")
    .setInputFiles("public/media/bps-tasikmalaya.webp");
  await admin.getByRole("button", { name: "Simpan petugas" }).click();
  await expect(
    admin.getByText("Petugas Simulasi", { exact: true }),
  ).toBeVisible();
  await admin
    .getByRole("link", { name: "Panggil antrean", exact: true })
    .click();
  const lightPanel = await background(admin, ".control-panel:visible");
  await themeButton(admin).click();
  assert.notEqual(
    await background(admin, ".control-panel:visible"),
    lightPanel,
  );
  await themeButton(admin).click();
  await expect(
    monitor.getByRole("heading", { name: "Menunggu panggilan" }),
  ).toBeVisible();
  await expect(monitor.locator(".call-number")).toHaveCount(0);
  await expect(
    monitor.getByText("Mencerdaskan Bangsa dengan Data", { exact: true }),
  ).toHaveCount(0);
  const lightCard = await background(monitor, ".call-card");
  assert.equal(lightCard, "rgb(255, 255, 255)");
  await themeButton(monitor).click();
  const darkCard = await background(monitor, ".call-card");
  assert.notEqual(darkCard, lightCard);
  await themeButton(monitor).click();
  await monitor.getByRole("button", { name: "Layar penuh" }).click();
  await expect(monitor.locator(".tv-mode")).toBeVisible();
  assert.equal(await background(monitor, ".call-card"), lightCard);
  assert.equal(await background(monitor, ".tv-mode"), "rgb(255, 255, 255)");
  await expect(monitor.locator(".monitor-header img")).toHaveCount(4);
  await expect(monitor.locator(".monitor-welcome")).toBeVisible();
  await expect(monitor.locator(".monitor-header .header-actions")).toBeHidden();
  await expect(monitor.locator(".monitor-date-card .clock")).toBeVisible();
  await expect(monitor.locator(".call-card .clock")).toHaveCount(0);
  const box = await monitor.locator(".video-frame").boundingBox();
  assert.ok(Math.abs(box.width / box.height - 16 / 9) < 0.02);
  await screenshot(monitor, "monitor-penuh");
  await monitor.evaluate(() => document.exitFullscreen());
  await monitor.waitForFunction(() => window.qaVideo === "q9BYxUJ-4z4");
  await query(
    "INSERT INTO " +
      quote(app) +
      ".ticket(request_key,day,number,service_id,service_name,kind,name,purpose,status,created_at,called_at,serving_at,call_order) VALUES (?, '2001-01-01',88,1,'Arsip','guest','Tamu simulasi','Arsip','serving','2001-01-01 09:00:00','2001-01-01 09:05:00','2001-01-01 09:05:00',1)",
    [randomUUID()],
  );
  await expect(monitor.locator(".call-number")).toHaveText("A-088");
  await expect(monitor.locator(".call-heading")).toHaveText(
    "Panggilan terakhir",
  );
  assert.equal(await monitor.evaluate(() => window.qaVolumes?.length ?? 0), 0);
  await guest.getByLabel("Nama lengkap").fill("Tamu Simulasi");
  await guest.getByLabel("Nomor handphone").fill("080000000001");
  await guest.getByLabel("Alamat", { exact: true }).fill("Alamat simulasi");
  await guest
    .getByLabel("Pekerjaan", { exact: true })
    .selectOption("Pelajar/Mahasiswa");
  await guest.getByLabel("Instansi", { exact: true }).selectOption("Swasta");
  await guest
    .getByLabel("Keperluan", { exact: true })
    .selectOption("Konsultasi Statistik");
  await guest.getByRole("button", { name: "Simpan dan cetak nomor" }).click();
  await expect(guest.locator("main [role=alert]")).toContainText("foto");
  await partner.getByRole("button", { name: /Buku Mitra/ }).click();
  await partner.getByLabel("NIK sesuai SOBAT BPS").fill("0000000000000001");
  await partner.getByRole("button", { name: "Periksa NIK" }).click();
  await expect(partner.getByText("Mitra terdaftar")).toBeVisible();
  await partner
    .getByLabel("Keperluan", { exact: true })
    .selectOption("Input/Entri Data");
  await Promise.all(
    [guest, partner].map(async (page) => {
      await page.getByRole("button", { name: "Buka kamera" }).click();
      await page.waitForFunction(
        () => document.querySelector("video")?.videoWidth > 0,
      );
      await page
        .getByRole("button", { name: "Ambil foto", exact: true })
        .click();
      await expect(page.getByText("Foto siap digunakan")).toBeVisible();
    }),
  );
  await screenshot(guest, "loket-formulir");
  const bodySent = guest.waitForRequest(
    (r) => r.url().endsWith("/api/visits") && r.method() === "POST",
  );
  const responses = [guest, partner].map((p) =>
    p.waitForResponse(
      (r) => r.url().endsWith("/api/visits") && r.request().method() === "POST",
    ),
  );
  await Promise.all([
    guest.getByRole("button", { name: "Simpan dan cetak nomor" }).click(),
    partner.getByRole("button", { name: "Simpan kunjungan" }).click(),
  ]);
  const [guestResponse, partnerResponse] = await Promise.all(responses);
  const guestReceipt = await guestResponse.json();
  const partnerResult = await partnerResponse.json();
  assert.equal(guestResponse.status(), 200, JSON.stringify(guestReceipt));
  assert.equal(partnerResponse.status(), 200, JSON.stringify(partnerResult));
  assert.equal(guestReceipt.queued, true);
  assert.equal(guestReceipt.number, 1);
  assert.equal(guestReceipt.submitted, false);
  assert.deepEqual(partnerResult, { queued: false });
  await expect(
    partner.getByRole("heading", { name: "Kunjungan mitra berhasil dicatat" }),
  ).toBeVisible();
  assert.equal(await partner.evaluate(() => window.qaPrinted ?? 0), 0);
  await partner.getByRole("button", { name: "Selesai" }).click();
  await expect(
    partner.getByRole("heading", { name: "Buku Tamu" }),
  ).toBeVisible();
  await expect(guest.getByRole("dialog")).toBeVisible();
  await expect(guest.locator(".ticket-preview strong")).toHaveText("A-001");
  await expect(guest.locator(".ticket-dialog-actions button")).toHaveCount(2);
  await guest.getByRole("button", { name: "Print", exact: true }).click();
  await expect.poll(() => disconnected).toBe(false);
  await guest.keyboard.press("Escape");
  await expect(guest.getByRole("dialog")).toBeVisible();
  finishFirstPrint();
  await expect(guest.getByRole("alert")).toContainText("Printer uji terputus");
  await guest.getByRole("button", { name: "Print", exact: true }).click();
  await expect(guest.getByRole("status")).toContainText("Tiket sudah dikirim");
  await guest.getByRole("button", { name: "Print lagi", exact: true }).click();
  await expect(guest.getByRole("status")).toContainText("Tiket sudah dikirim");
  assert.deepEqual(printed, [["A-001", "A-001"], []]);
  await guest.getByRole("button", { name: "Selesai" }).click();
  await expect(guest.getByRole("heading", { name: "Buku Tamu" })).toBeVisible();
  assert.equal(await guest.evaluate(() => window.qaPrinted ?? 0), 0);
  assert.equal(guestReceipt.officerName, "Petugas Simulasi");
  assert.ok(existsSync(path.join(folder, "A-001.bin")));
  if (process.env.SUMPING_QA_SCREENSHOTS) {
    await copyFile(
      path.join(folder, "A-001.bin"),
      path.join(process.env.SUMPING_QA_SCREENSHOTS, "tiket.bin"),
    );
  }
  const payload = (await bodySent).postDataJSON();
  const reassign = await adminCtx.request.post("/api/admin/officers", {
    data: {
      serviceId: payload.serviceId,
      purpose: payload.purpose,
      name: "Petugas Pengganti",
      removePhoto: true,
    },
  });
  assert.equal(reassign.status(), 200);
  const retry = await ctx1.request.post("/api/visits", { data: payload });
  assert.deepEqual(await retry.json(), guestReceipt);
  assert.equal(
    (await query("SELECT COUNT(*) n FROM " + quote(legacy) + ".tamu"))[0].n,
    1,
  );
  assert.equal(
    (
      await query(
        "SELECT COUNT(*) n FROM " + quote(legacy) + ".kunjungan_mitra",
      )
    )[0].n,
    0,
  );
  assert.equal(
    (await query("SELECT COUNT(*) n FROM " + quote(app) + ".partner_visit"))[0]
      .n,
    1,
  );
  for (const sub of ["guest", "partner"])
    assert.equal((await readdir(path.join(folder, sub))).length, 1);
  await expect(guest.getByRole("heading", { name: "Buku Tamu" })).toBeVisible();
  const historyApi = await (
    await ctx1.request.get("/api/history?kind=guest")
  ).json();
  assert.deepEqual(
    Object.keys(historyApi.rows[0]).sort(),
    [
      "id",
      "name",
      "time",
      "purpose",
      "institution",
      "occupation",
      "photo",
    ].sort(),
  );
  const pic = await ctx1.request.get(
    "/api/history/photo?kind=guest&id=" + historyApi.rows[0].id,
  );
  assert.equal(pic.status(), 200);
  assert.match(pic.headers()["content-type"], /webp/);
  await guest.getByRole("button", { name: "Pilih layanan lain" }).click();
  await expect(guest.getByRole("button", { name: /Buku Tamu/ })).toBeVisible();
  for (let i = 0; i < 9; i++)
    await query(
      "INSERT INTO " +
        quote(legacy) +
        ".tamu(tanggal,nama,alamat,no_hp,email,pekerjaan,keperluan,instansi,gambar) VALUES ('2001-01-01','Tamu arsip','','','','Pelajar','Baca','Kampus','')",
    );
  await guest.getByRole("button", { name: /Buku Tamu/ }).click();
  await expect(
    guest.getByRole("heading", { name: "Riwayat kunjungan tamu" }),
  ).toBeVisible();
  await expect(guest.locator(".legacy-history tbody tr")).toHaveCount(8);
  await guest.getByRole("button", { name: "Halaman berikutnya" }).click();
  await expect(guest.locator(".legacy-history tbody tr")).toHaveCount(2);
  await guest.getByRole("button", { name: "Pilih layanan lain" }).click();
  await partner.getByRole("button", { name: "Pilih layanan lain" }).click();
  await partner.getByRole("button", { name: /Buku Mitra/ }).click();
  await expect(partner.locator(".legacy-history tbody")).toContainText(
    "Mitra Simulasi",
  );
  await admin
    .getByRole("button", { name: /Panggil berikutnya.*A-001/ })
    .click();
  await expect(monitor.locator(".call-number")).toHaveText("A-001");
  const queueNow = async () =>
    (await adminCtx.request.get("/api/admin/queue")).json();
  const assignedNumber = "A-" + String(guestReceipt.number).padStart(3, "0");
  async function checkOfficer() {
    const shown = await monitor.locator(".call-number").innerText();
    const assigned = shown === assignedNumber;
    await expect(monitor.locator(".officer-card p")).toHaveText(
      assigned ? "Petugas Simulasi" : "Belum ditugaskan",
    );
    if (assigned) {
      await expect(monitor.locator("img.officer-portrait")).toBeVisible();
      await monitor.waitForFunction(
        () =>
          document.querySelector("img.officer-portrait")?.naturalHeight === 320,
      );
    }
  }
  await checkOfficer();
  const first = await queueNow();
  assert.equal(first.current.status, "serving");
  const staleCall = {
    action: "next",
    day: first.day,
    ticketId: first.current.id,
    currentId: null,
  };
  assert.equal(
    (
      await adminCtx.request.post("/api/admin/queue", { data: staleCall })
    ).status(),
    409,
  );
  assert.equal((await queueNow()).current.id, first.current.id);
  const getTimes = async () =>
    (
      await query(
        "SELECT serving_at started, first_called_at firstCall FROM " +
          quote(app) +
          ".ticket WHERE id=?",
        [first.current.id],
      )
    )[0];
  const firstTimes = await getTimes();
  await monitor.waitForFunction(() => window.qaVolume === 8);
  await monitor.waitForFunction(
    () => window.qaVolume === 63 && window.qaVolumes.includes(8),
    {},
    { timeout: 25000 },
  );
  await screenshot(admin, "panggilan");
  await screenshot(monitor, "monitor");
  const before = await monitor.evaluate(() => window.qaVolumes.length);
  await admin.getByRole("button", { name: "Panggil ulang" }).click();
  await monitor.waitForFunction(
    (n) => window.qaVolumes.length > n && window.qaVolume === 8,
    before,
  );
  assert.deepEqual(await getTimes(), firstTimes);
  await admin.getByRole("button", { name: "Lewati", exact: true }).click();
  await expect(monitor.locator(".call-heading")).toHaveText(
    "Panggilan terakhir",
  );
  await expect(monitor.locator(".call-number")).toHaveText("A-001");
  assert.equal((await queueNow()).current, null);
  await partner.goto("/loket");
  await partner.getByRole("button", { name: /Pengaduan/ }).click();
  await partner.getByLabel("Nama lengkap").fill("Pengadu Simulasi");
  await partner.getByLabel("Nomor handphone / WhatsApp").fill("080000000003");
  await partner.getByLabel("Kategori pengaduan").selectOption("Pelayanan");
  await partner.getByLabel("Uraian pengaduan").fill("Pengaduan simulasi untuk uji alur.");
  await partner.getByRole("button", { name: "Buka kamera" }).click();
  await partner.waitForFunction(() => document.querySelector("video")?.videoWidth > 0);
  await partner.getByRole("button", { name: "Ambil foto" }).click();
  await expect(partner.getByText("Foto siap digunakan")).toBeVisible();
  await partner.getByRole("button", { name: "Simpan dan cetak nomor" }).click();
  await expect(partner.locator(".ticket-preview strong")).toHaveText("A-002");
  await partner.getByRole("button", { name: "Print", exact: true }).click();
  await expect(partner.getByRole("status")).toContainText("Tiket sudah dikirim");
  assert.equal(await partner.evaluate(() => window.qaPrinted ?? 0), 0);
  assert.deepEqual(printed, [["A-001", "A-001"], ["A-002"]]);
  await partner.getByRole("button", { name: "Selesai" }).click();
  await admin
    .getByRole("link", { name: "Panggil antrean", exact: true })
    .click();
  await admin
    .getByRole("button", { name: /Panggil berikutnya.*A-002/ })
    .click();
  await expect(monitor.locator(".call-number")).toHaveText("A-002");
  await checkOfficer();
  await query(
    "UPDATE " +
      quote(app) +
      ".ticket SET serving_at=DATE_SUB(serving_at,INTERVAL 120 SECOND) WHERE day=? AND number=2",
    [first.day],
  );
  await admin.getByRole("button", { name: "Panggil kembali" }).click();
  await expect(monitor.locator(".call-number")).toHaveText("A-001");
  await checkOfficer();
  const restored = await queueNow();
  assert.equal(restored.counts.done, 1);
  assert.equal(restored.current.id, first.current.id);
  assert.equal(restored.current.status, "serving");
  await admin.getByRole("button", { name: "Selesaikan pelayanan" }).click();
  await expect.poll(async () => (await queueNow()).current).toBeNull();
  const finished = await queueNow();
  assert.equal(finished.current, null);
  assert.equal(finished.counts.done, 2);
  const duration = await query(
    "SELECT service_seconds FROM " + quote(app) + ".ticket WHERE id=?",
    [first.current.id],
  );
  assert.notEqual(duration[0].service_seconds, null);
  const finalComplaint = await ctx1.request.post("/api/visits", {
    data: {
      ...payload,
      requestKey: randomUUID(),
      kind: "complaint",
      serviceId: 3,
      purpose: "Pelayanan",
      detail: "Pengaduan simulasi berikutnya.",
    },
  });
  assert.equal((await finalComplaint.json()).number, 3);
  await admin
    .getByRole("button", { name: /Panggil berikutnya.*A-003/ })
    .click();
  await expect(monitor.locator(".call-number")).toHaveText("A-003");
  const advanced = await queueNow();
  assert.equal(advanced.counts.done, 2);
  assert.equal(advanced.current.status, "serving");
  await expect(
    admin.getByRole("button", { name: /Panggil berikutnya/ }),
  ).toBeDisabled();
  assert.equal((await readdir(path.join(folder, "complaint"))).length, 2);
  await admin
    .getByRole("link", { name: "Rekap kunjungan", exact: true })
    .click();
  await expect(
    admin.getByRole("heading", { name: "Rekap kunjungan", exact: true }),
  ).toBeVisible();
  await expect(admin.locator("tbody:visible tr")).toHaveCount(3);
  for (const period of ["week", "month", "quarter", "semester", "all", "day"]) {
    const [response] = await Promise.all([
      admin.waitForResponse((r) =>
        r.url().includes("/api/admin/report?period=" + period + "&"),
      ),
      admin.getByRole("combobox", { name: /Periode/ }).selectOption(period),
    ]);
    assert.equal(response.status(), 200);
    await expect(admin.locator("tbody:visible tr")).toHaveCount(
      period === "all" ? 5 : 3,
    );
  }
  await expect(
    admin.getByText("Rerata durasi layanan", { exact: true }),
  ).toBeVisible();
  await expect(
    admin.getByRole("heading", { name: "Jam sibuk pelayanan" }),
  ).toBeVisible();
  const metrics = await (
    await adminCtx.request.get("/api/admin/report?period=day")
  ).json();
  assert.equal(typeof metrics.serve, "number");
  assert.ok(
    metrics.serve >= 60,
    "Rerata dua pelayanan harus memasukkan dua menit yang terukur",
  );
  assert.equal(typeof metrics.wait, "number");
  await expect(monitor.locator(".previous-calls")).toHaveCount(0);
  await screenshot(admin, "rekap");
  const csv = await adminCtx.request.get("/api/admin/export?period=all");
  assert.equal(csv.status(), 200);
  assert.match(await csv.text(), /Berakhir/);
  const print = await adminCtx.newPage();
  await print.goto("/admin/cetak?period=all");
  await expect(print.locator("tbody tr")).toHaveCount(5);
  const pdf = await print.pdf({ preferCSSPageSize: true });
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  await print.close();
  await admin
    .locator("tbody:visible tr")
    .filter({ hasText: "Pengaduan simulasi untuk uji alur." })
    .getByText("Pelayanan", { exact: true })
    .click();
  await expect(
    admin.getByText("Pengaduan simulasi untuk uji alur."),
  ).toBeVisible();
  await admin.getByRole("link", { name: "Menu layanan", exact: true }).click();
  await admin.getByRole("button", { name: "Edit Buku Tamu" }).click();
  await admin.getByLabel("Nama layanan").fill("Buku Kunjungan");
  await admin.getByRole("button", { name: "Simpan layanan" }).click();
  await expect(
    admin.getByRole("heading", { name: /Buku Kunjungan/ }),
  ).toBeVisible();
  await admin.getByRole("button", { name: "Tambah layanan" }).click();
  await admin.getByLabel("Nama layanan").fill("Layanan Simulasi");
  await admin
    .getByLabel("Deskripsi", { exact: true })
    .fill("Pendaftaran simulasi.");
  await admin.getByLabel(/Pilihan keperluan/).fill("Keperluan simulasi");
  await admin.getByRole("button", { name: "Simpan layanan" }).click();
  await guest.goto("/loket");
  await expect(
    guest.getByRole("button", { name: /Layanan Simulasi/ }),
  ).toBeVisible();
  await admin.getByRole("button", { name: "Edit Layanan Simulasi" }).click();
  await admin.getByLabel("Tampilkan di loket").uncheck();
  await admin.getByRole("button", { name: "Simpan layanan" }).click();
  await expect(admin.getByText("Nonaktif", { exact: true })).toBeVisible();
  await guest.reload();
  await expect(
    guest.getByRole("button", { name: /Layanan Simulasi/ }),
  ).toHaveCount(0);
  await admin
    .getByRole("link", { name: "Panggil antrean", exact: true })
    .click();
  const resetConfirmation = admin
    .waitForEvent("dialog")
    .then(async (dialog) => {
      const message = dialog.message();
      await dialog.accept();
      return message;
    });
  await admin.getByRole("button", { name: "Reset data hari ini" }).click();
  assert.match(await resetConfirmation, /tidak dapat dibatalkan/i);
  await expect(admin.locator(".reset-success")).toBeVisible();
  const emptyQueue = await queueNow();
  assert.equal(emptyQueue.current, null);
  assert.equal(emptyQueue.waiting.length, 0);
  assert.equal(
    (
      await query(
        "SELECT COUNT(*) n FROM " + quote(app) + ".ticket WHERE day=?",
        [first.day],
      )
    )[0].n,
    0,
  );
  assert.equal(
    (await query("SELECT COUNT(*) n FROM " + quote(app) + ".partner_visit"))[0]
      .n,
    0,
  );
  assert.equal(
    (await query("SELECT COUNT(*) n FROM " + quote(app) + ".complaint"))[0].n,
    0,
  );
  assert.equal(
    (await query("SELECT COUNT(*) n FROM " + quote(legacy) + ".tamu"))[0].n,
    9,
  );
  for (const sub of ["guest", "partner", "complaint"])
    assert.equal((await readdir(path.join(folder, sub))).length, 0);
  await admin.getByRole("button", { name: "Keluar dari akun" }).click();
  await expect(
    admin.getByRole("heading", { name: "Masuk admin" }),
  ).toBeVisible();
  assert.equal((await adminCtx.request.get("/api/admin/queue")).status(), 401);
  assert.deepEqual(errors, []);
  console.log(
    "Lulus: akses publik/admin, dua loket serentak, kamera, cetak, idempotensi, Sabuta/Sakumit, pengaduan, panggilan dan volume, enam periode, ekspor, konfigurasi layanan dan logout.",
  );
} catch (error) {
  console.error(logs);
  throw error;
} finally {
  finishFirstPrint();
  await browser?.close();
  await Promise.all(
    printers.filter((printer) => printer.listening).map(
      (printer) => new Promise((resolve) => printer.close(resolve)),
    ),
  );
  if (server && server.exitCode === null) {
    const closed = new Promise((r) => server.once("close", r));
    server.kill();
    await closed;
  }
  for (const name of created.reverse())
    await sql.query("DROP DATABASE " + quote(name));
  await sql.end();
  await rm(folder, { recursive: true, force: true });
}
