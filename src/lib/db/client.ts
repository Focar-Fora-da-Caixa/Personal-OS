import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

function createDatabase() {
  const url = process.env.DATABASE_URL;
  if (!url || !url.startsWith("mysql://")) throw new Error("DATABASE_URL não configurada.");
  const pool = mysql.createPool({ uri: url, connectionLimit: 3, timezone: "Z", enableKeepAlive: true });
  return drizzle({ client: pool, schema, mode: "default" });
}

let instance: ReturnType<typeof createDatabase> | undefined;
export function getDatabase() {
  return instance ??= createDatabase();
}
