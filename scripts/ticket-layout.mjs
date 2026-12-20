import path from "node:path";
import sharp from "sharp";

const width = 384;
const media = path.join(process.cwd(), "public", "media");
const logos = [
  { file: "bps-tasikmalaya.webp", left: 6, width: 195 },
  { file: "berakhlak.webp", left: 215, width: 76 },
  { file: "bangga-melayani-bangsa.webp", left: 302, width: 75 },
];

function escapeMarkup(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export async function renderTicket({ code, time, name }) {
  const layers = [];
  for (const logo of logos) {
    const { data, info } = await sharp(path.join(media, logo.file))
      .resize(logo.width, 40, { fit: "inside" })
      .flatten({ background: "white" })
      .grayscale()
      .threshold(213)
      .png()
      .toBuffer({ resolveWithObject: true });
    layers.push({
      input: data,
      left: logo.left + Math.floor((logo.width - info.width) / 2),
      top: 27 + Math.floor((40 - info.height) / 2),
    });
  }

  async function center(value, top, size, bold = false) {
    const { data, info } = await sharp({
      text: {
        text: escapeMarkup(value),
        font: `Arial ${bold ? "Bold " : ""}${size}`,
        width: width - 16,
        wrap: "word-char",
        align: "centre",
        dpi: 72,
        rgba: true,
      },
    })
      .png()
      .toBuffer({ resolveWithObject: true });
    layers.push({
      input: data,
      left: Math.floor((width - info.width) / 2),
      top,
    });
    return top + info.height;
  }

  await center("Nomor antrean Anda", 117, 22, true);
  await center(code, 186, Math.min(76, Math.floor(545 / code.length)), true);
  await center(time, 304, 21);
  await center("Petugas pelayanan", 356, 21);
  const nameEnd = await center(name, 401, 22, true);
  const divider = nameEnd + 28;
  let bottom = divider + 32;
  for (const line of [
    "PELAYANAN PUBLIK PRIMA!",
    "BERSIH DALAM MELAYANI!",
    "BEBAS PUNGUTAN!",
  ]) {
    bottom = (await center(line, bottom, 21)) + 17;
  }

  const height = bottom + 28;
  const frame =
    Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
    <rect width="100%" height="100%" fill="white"/>
    <path d="M6 92H378 M6 ${divider}H378" stroke="black" stroke-width="2" stroke-dasharray="7 4"/>
    <rect x="7" y="158" width="370" height="116" rx="8" fill="none" stroke="black" stroke-width="3"/>
  </svg>`);
  const composed = await sharp(frame).composite(layers).png().toBuffer();
  const pixels = await sharp(composed)
    .removeAlpha()
    .grayscale()
    .raw()
    .toBuffer();
  return { pixels, width, height };
}

// XP-58 reads each 24-dot strip by column: three bytes per column, top pixel first.
export function encodeTicket({ pixels, width, height }) {
  const parts = [Buffer.from([0x1b, 0x40, 0x1b, 0x33, 24])];
  for (let top = 0; top < height; top += 24) {
    const strip = Buffer.alloc(width * 3);
    for (let y = 0; y < Math.min(24, height - top); y++) {
      for (let x = 0; x < width; x++) {
        if (pixels[(top + y) * width + x] < 160)
          strip[x * 3 + (y >> 3)] |= 0x80 >> y % 8;
      }
    }
    parts.push(
      Buffer.from([0x1b, 0x2a, 33, width & 255, width >> 8]),
      strip,
      Buffer.from([10]),
    );
  }
  parts.push(Buffer.from([0x1b, 0x32, 0x1b, 0x64, 3]));
  return Buffer.concat(parts);
}
