import assert from "node:assert/strict";
import test from "node:test";
import { renderTicket, encodeTicket } from "../scripts/ticket-layout.mjs";

test("XP-58 mempertahankan urutan kolom, bit teratas dan baris terakhir", () => {
  const pixels = Buffer.alloc(2 * 25, 255);
  for (const [x, y] of [
    [0, 0],
    [0, 7],
    [1, 8],
    [0, 23],
    [1, 24],
  ]) {
    pixels[y * 2 + x] = 0;
  }
  const result = encodeTicket({ pixels, width: 2, height: 25 });
  assert.deepEqual(
    [...result],
    [
      27, 64, 27, 51, 24, 27, 42, 33, 2, 0, 129, 0, 1, 0, 128, 0, 10, 27, 42,
      33, 2, 0, 0, 0, 0, 128, 0, 0, 10, 27, 50, 27, 100, 3,
    ],
  );
});

test("tiga logo, nomor, nama petugas, dan slogan menghasilkan tinta", async () => {
  const { pixels, width, height } = await renderTicket({
    code: "A-001",
    time: "Kamis, 10/12/2026 | 10:06:36",
    name: "Petugas A & B",
  });
  assert.equal(width, 384);
  function ink(left: number, right: number, top: number, bottom: number) {
    for (let y = top; y < bottom; y++)
      if (
        pixels
          .subarray(y * width + left, y * width + right)
          .some((v: number) => v < 160)
      )
        return true;
    return false;
  }
  for (const [left, right] of [
    [6, 201],
    [215, 291],
    [302, 377],
  ]) {
    assert.ok(ink(left, right, 27, 67));
  }
  assert.ok(ink(100, 280, 186, 260));
  assert.ok(ink(60, 324, 401, 440));
  assert.ok(ink(20, 364, 490, height - 28));
});
