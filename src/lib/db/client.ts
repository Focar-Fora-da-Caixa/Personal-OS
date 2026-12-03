import "server-only";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";
import { readDatabaseConfig } from "./config";

function createDatabase() {
  const { config } = readDatabaseConfig();
  if (!config) throw new Error("Conexão do banco não configurada.");
  const pool = mysql.createPool({ ...config, connectionLimit: 3, timezone: "Z", enableKeepAlive: true });
  return drizzle({ client: pool, schema, mode: "default" });
}

let instance: ReturnType<typeof createDatabase> | undefined;
export function getDatabase() {
  return instance ??= createDatabase();
}
