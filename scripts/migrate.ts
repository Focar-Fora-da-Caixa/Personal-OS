import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { readDatabaseConfig } from "../src/lib/db/config";

async function main() {
  const { config } = readDatabaseConfig();
  if (!config) throw new Error("Configure a conexão do banco.");
  const client = await mysql.createConnection({ ...config, timezone: "Z", multipleStatements: false });
  try {
    await migrate(drizzle({ client }), { migrationsFolder: "db/migrations" });
    console.log("Migrations aplicadas.");
  } finally { await client.end(); }
}
main().catch(() => { console.error("Falha na migration. Verifique conexão, versão e permissões do banco; detalhes sensíveis não são exibidos."); process.exitCode = 1; });
