import assert from "node:assert/strict";
import test from "node:test";
import {
  announcementFiles,
  code,
  ticketTime,
  periodBounds,
  today,
  wibNow,
} from "../lib/domain";
test("rekaman OGG utuh segera setelah bel untuk A-001 sampai A-005", () => {
  for (let number = 1; number <= 5; number++)
    assert.deepEqual(announcementFiles(number), ["bel.mp3", number + ".ogg"]);
  assert.deepEqual(announcementFiles(16), [
    "bel.mp3",
    "awal.mp3",
    "0.mp3",
    "1.mp3",
    "6.mp3",
    "akhir.mp3",
  ]);
});

test("nomor A dan pergantian hari tepat tengah malam WIB", () => {
  assert.equal(ticketTime("2026-12-10 10:06:36"), "Kamis, 10/12/2026 | 10:06:36");
  assert.equal(code(1), "A-001");
  assert.equal(code(1001), "A-1001");
  assert.equal(today(new Date("2026-12-31T16:59:59Z")), "2026-12-31");
  assert.equal(wibNow(new Date("2026-12-31T17:00:00Z")), "2027-01-01 00:00:00");
});
test("batas periode kalender, minggu lintas tahun dan bulan kabisat", () => {
  assert.deepEqual(periodBounds("week", "2027-01-01"), {
    start: "2026-12-28",
    end: "2027-01-03",
  });
  assert.deepEqual(periodBounds("month", "2028-02-12"), {
    start: "2028-02-01",
    end: "2028-02-29",
  });
  assert.deepEqual(periodBounds("quarter", "2026-12-09"), {
    start: "2026-10-01",
    end: "2026-12-31",
  });
  assert.deepEqual(periodBounds("semester", "2026-06-30"), {
    start: "2026-01-01",
    end: "2026-06-30",
  });
  assert.deepEqual(periodBounds("semester", "2026-07-01"), {
    start: "2026-07-01",
    end: "2026-12-31",
  });
  assert.deepEqual(periodBounds("day", "2026-12-09"), {
    start: "2026-12-09",
    end: "2026-12-09",
  });
  assert.equal(periodBounds("all", "2026-12-09"), null);
});
