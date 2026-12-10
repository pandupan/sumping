import {
  int,
  mysqlSchema,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

// Existing XAMPP tables. Excluded from the Sumping migration.
const legacy = mysqlSchema(process.env.LEGACY_DATABASE ?? "3278_sabuta");
export const guests = legacy.table("tamu", {
  id: int("id").primaryKey().autoincrement(),
  date: timestamp("tanggal"),
  name: varchar("nama", { length: 50 }).notNull(),
  address: varchar("alamat", { length: 80 }).notNull(),
  phone: varchar("no_hp", { length: 20 }).notNull(),
  email: varchar("email", { length: 50 }).notNull(),
  occupation: varchar("pekerjaan", { length: 50 }).notNull(),
  institution: varchar("instansi", { length: 50 }).notNull(),
  purpose: varchar("keperluan", { length: 50 }).notNull(),
  photo: varchar("gambar", { length: 50 }).notNull(),
});
export const partners = legacy.table("mitra", {
  id: int("id_mitra").primaryKey().autoincrement(),
  nik: varchar("nik", { length: 20 }).notNull(),
  name: varchar("nama", { length: 100 }).notNull(),
  address: text("alamat").notNull(),
  phone: varchar("nohp", { length: 20 }).notNull(),
  email: varchar("email", { length: 75 }).notNull(),
});
export const partnerVisits = legacy.table("kunjungan_mitra", {
  id: int("id").primaryKey().autoincrement(),
  partnerId: int("id_mitra").notNull(),
  date: timestamp("tanggal"),
  purpose: varchar("keperluan", { length: 50 }).notNull(),
  photo: varchar("gambar", { length: 50 }).notNull(),
});
