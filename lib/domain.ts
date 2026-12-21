import { z } from "zod";

export const kinds = ["guest", "partner", "complaint"] as const;
export type Kind = (typeof kinds)[number];
export const kindLabel = {
  guest: "Buku Tamu",
  partner: "Buku Mitra",
  complaint: "Pengaduan",
};
export const occupations = [
  "Pelajar/Mahasiswa",
  "Peneliti/Dosen",
  "ASN/PNS/TNI/POLRI",
  "Pegawai BUMN/D",
  "Umum/Swasta",
];
export const institutions = [
  "Lembaga Penelitian dan Pendidikan",
  "Pemerintah Kota Tasikmalaya",
  "Pemerintah Kabupaten Kota",
  "Pemerintah Provinsi/Pusat",
  "Instansi Vertikal",
  "BUMN/BUMD",
  "Swasta",
];
const required = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Kolom wajib diisi.")
    .max(max, "Isian terlalu panjang.");
export const serviceInput = z.object({
  name: required(80),
  kind: z.enum(kinds),
  description: required(180),
  purposes: z
    .array(required(50))
    .max(24)
    .transform((values) => [
      ...new Set(values.filter((v) => v.toLowerCase() !== "lainnya")),
    ]),
  active: z.boolean(),
});
export type Service = z.output<typeof serviceInput> & { id: number };
export const nikInput = z
  .string()
  .regex(/^\d{16}$/, "Masukkan 16 digit NIK sesuai SOBAT BPS.");
const phone = z
  .string()
  .regex(/^\d{10,13}$/, "Nomor handphone harus terdiri dari 10–13 digit.");
const email = z.union([
  z.literal(""),
  z.email("Alamat email tidak valid.").max(50),
]);
const visitBase = z.object({
  serviceId: z.number().int().positive(),
  requestKey: z.uuid(),
  purpose: required(50),
  otherPurpose: z.boolean(),
  photo: z
    .string()
    .min(1, "Ambil foto terlebih dahulu.")
    .max(1500000)
    .regex(
      /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/,
      "Format foto tidak didukung.",
    ),
});
export const visitInput = z.discriminatedUnion("kind", [
  visitBase.extend({
    kind: z.literal("guest"),
    name: required(50),
    phone,
    email,
    address: required(80),
    occupation: required(50),
    institution: required(50),
  }),
  visitBase.extend({ kind: z.literal("partner"), nik: nikInput }),
  visitBase.extend({
    kind: z.literal("complaint"),
    name: required(100),
    phone,
    email,
    detail: required(4000),
  }),
]);
export type Visit = z.output<typeof visitInput>;
export const actionInput = z.object({
  action: z.enum(["next", "recall", "skip", "restore", "finish"]),
  ticketId: z.number().int().positive(),
  currentId: z.number().int().positive().nullish(),
  day: z.iso.date(),
});
export const periodLabels = {
  day: "Harian",
  week: "Mingguan",
  month: "Bulanan",
  quarter: "Triwulan",
  semester: "Semester",
  all: "Keseluruhan",
};
export type Period = keyof typeof periodLabels;
export const statusLabel = {
  waiting: "Menunggu",
  called: "Dipanggil",
  serving: "Dilayani",
  done: "Selesai",
  skipped: "Dilewati",
  expired: "Berakhir",
};
export type QueueStatus = keyof typeof statusLabel;
export const code = (num: number) => "A-" + String(num).padStart(3, "0");
export function announcementFiles(number: number) {
  if (number >= 1 && number <= 5) return ["bel.mp3", number + ".ogg"];
  return [
    "bel.mp3",
    "awal.mp3",
    ...Array.from(String(number).padStart(3, "0"), (digit) => digit + ".mp3"),
    "akhir.mp3",
  ];
}
const jakarta = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});
export const wibNow = (time = new Date()) => jakarta.format(time);
export const today = (time = new Date()) => wibNow(time).slice(0, 10);
export const dateLabel = (day: string, long = false) =>
  new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: long ? "long" : "short",
    year: "numeric",
    ...(long && { weekday: "long" }),
    timeZone: "UTC",
  }).format(new Date(day + "T12:00:00Z"));
export function periodBounds(period: Period, anchor: string) {
  if (period === "all") return null;
  const d = new Date(anchor + "T00:00:00Z");
  const start = new Date(d);
  const end = new Date(d);
  if (period === "week") {
    start.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    end.setTime(start.getTime());
    end.setUTCDate(start.getUTCDate() + 6);
  } else if (period !== "day") {
    const span = { month: 1, quarter: 3, semester: 6 }[period];
    const month = Math.floor(d.getUTCMonth() / span) * span;
    start.setUTCMonth(month, 1);
    end.setUTCMonth(month + span, 0);
  }
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}
export function ticketTime(stamp: string) {
  const [day, time] = stamp.split(" ");
  const weekday = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    timeZone: "UTC",
  }).format(new Date(day + "T12:00:00Z"));
  return weekday + ", " + day.split("-").reverse().join("/") + " | " + time;
}
export type Assignment = {
  serviceId: number;
  purpose: string;
  officerId: number;
  name: string;
  hasPhoto: boolean;
};
export type Receipt = {
  officerName: string | null;
  day: string;
  number: number;
  serviceName: string;
  createdAt: string;
};
export type VisitRegistration =
  | ({ queued: true } & Receipt)
  | { queued: false };
export type VisitResult =
  | ({ queued: true; submitted: boolean } & Receipt)
  | { queued: false };
