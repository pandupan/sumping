import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";

export const databaseUrl =
  process.env.DATABASE_URL ?? "mysql://root@127.0.0.1:3306/sumping";
function connect() {
  const pool = mysql.createPool({
    uri: databaseUrl,
    connectionLimit: 10,
    timezone: "Z",
    charset: "utf8mb4",
  });
  // Drizzle stores auth dates in UTC. Legacy TIMESTAMP inputs use an explicit UTC conversion.
  pool.on("connection", (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
  return pool;
}
const shared = globalThis as typeof globalThis & {
  sumpingPool?: ReturnType<typeof connect>;
};
export const pool = (shared.sumpingPool ??= connect());
export const db = drizzle({ client: pool });
