import { betterAuth } from "better-auth";
import { connection } from "next/server";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { hostname, networkInterfaces } from "node:os";
import { db } from "./db";
import { user, session, account, verification } from "./schema";

const configuredUrl = process.env.BETTER_AUTH_URL
  ? new URL(process.env.BETTER_AUTH_URL)
  : null;
const hosts = [
  ...(configuredUrl ? [configuredUrl.hostname] : []),
  "localhost",
  "127.0.0.1",
  hostname(),
  ...Object.values(networkInterfaces())
    .flat()
    .filter((ip) => ip?.family === "IPv4")
    .map((ip) => ip!.address),
];
const allowedHosts = [...new Set(hosts.flatMap((host) => [host, host + ":*"]))];
export const auth = betterAuth({
  appName: "Sumping",
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: {
    allowedHosts,
    // Better Auth memakai cookie Secure di produksi saat protokolnya "auto".
    protocol: configuredUrl?.protocol === "https:" ? "https" : "http",
    fallback: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  },
  database: drizzleAdapter(db, {
    provider: "mysql",
    schema: { user, session, account, verification },
  }),
  trustedOrigins: allowedHosts.flatMap((host) => [
    "http://" + host,
    "https://" + host,
  ]),
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
    minPasswordLength: 5,
  },
  session: { expiresIn: 60 * 60 * 12 },
});
export async function adminSession(headers: Headers) {
  await connection();
  const result = await auth.api.getSession({ headers });
  return result?.user.id === "sumping-admin" ? result : null;
}
