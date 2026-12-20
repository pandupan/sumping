import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import mysql from "mysql2/promise";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";

async function main() {
  if (!existsSync(".env") && !process.env.DATABASE_URL) {
    writeFileSync(
      ".env",
      readFileSync(".env.example", "utf8").replace(
        "GENERATE_ON_SETUP",
        randomBytes(32).toString("hex"),
      ),
      { flag: "wx" },
    );
  }
  if (existsSync(".env")) {
    const config = readFileSync(".env", "utf8");
    if (/^BETTER_AUTH_SECRET=GENERATE_ON_SETUP\s*$/m.test(config)) {
      writeFileSync(
        ".env",
        config.replace(
          "BETTER_AUTH_SECRET=GENERATE_ON_SETUP",
          "BETTER_AUTH_SECRET=" + randomBytes(32).toString("hex"),
        ),
      );
    }
    process.loadEnvFile(".env");
  }
  const { databaseUrl, db, pool } = await import("../lib/db");
  const { user, account, services } = await import("../lib/schema");
  const url = new URL(databaseUrl);
  const name = url.pathname.slice(1);
  if (
    !/^[a-zA-Z0-9_]+$/.test(name) ||
    name === (process.env.LEGACY_DATABASE ?? "3278_sabuta")
  )
    throw new Error("Gunakan database khusus Sumping.");
  url.pathname = "/";
  const server = await mysql.createConnection(url.href);
  try {
    await server.query(
      "CREATE DATABASE IF NOT EXISTS " +
        server.escapeId(name) +
        " CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci",
    );
  } finally {
    await server.end();
  }
  try {
    await migrate(db, { migrationsFolder: "./drizzle" });
    await db.transaction(async (tx) => {
      if (
        !(
          await tx
            .select({ id: user.id })
            .from(user)
            .where(eq(user.id, "sumping-admin"))
        ).length
      ) {
        const now = new Date();
        await tx
          .insert(user)
          .values({
            id: "sumping-admin",
            name: "Administrator",
            email: "admin@sumping.local",
            emailVerified: true,
            createdAt: now,
            updatedAt: now,
          });
        await tx
          .insert(account)
          .values({
            id: "admin-credential",
            userId: "sumping-admin",
            accountId: "sumping-admin",
            providerId: "credential",
            password: await hashPassword(process.env.SUMPING_ADMIN_PASSWORD || "admin"),
            createdAt: now,
            updatedAt: now,
          });
      }
      if (
        !(await tx.select({ id: services.id }).from(services).limit(1)).length
      ) {
        await tx.insert(services).values([
          {
            name: "Buku Tamu",
            kind: "guest",
            description:
              "Untuk kunjungan umum, akses data, dan konsultasi statistik.",
            purposes: [
              "Akses Produk Statistik (PST Online)",
              "Konsultasi Statistik",
              "Rekomendasi Statistik",
              "Perpustakaan Statistik",
              "Pengaduan",
            ],
          },
          {
            name: "Buku Mitra",
            kind: "partner",
            description:
              "Catat kunjungan dan keperluan Anda sebagai mitra statistik BPS.",
            purposes: [
              "Input/Entri Data",
              "Perbaikan Data",
              "Berjumpa Karyawan",
            ],
          },
          {
            name: "Pengaduan",
            kind: "complaint",
            description:
              "Sampaikan pengalaman atau keluhan terkait pelayanan BPS.",
            purposes: ["Pelayanan", "Sarana dan Prasarana", "Perilaku Petugas"],
          },
        ]);
      }
    });
    console.log("Database Sumping siap.");
  } finally {
    await pool.end();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
