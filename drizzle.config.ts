import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Drizzle Kit runs outside Next.js, so load the same local connection settings.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  dialect: "mysql",
  schema: "./lib/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "mysql://root@127.0.0.1:3306/sumping",
  },
});
