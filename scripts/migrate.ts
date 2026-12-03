import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";

async function main() {
  if (!process.env.DATABASE_URL?.startsWith("mysql://")) throw new Error("Configure DATABASE_URL.");
  const client = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: "Z", multipleStatements: false });
  try {
    await migrate(drizzle({ client }), { migrationsFolder: "db/migrations" });
    console.log("Migrations aplicadas.");
  } finally { await client.end(); }
}
main().catch(() => { console.error("Falha na migration. Verifique conexão, versão e permissões do banco; detalhes sensíveis não são exibidos."); process.exitCode = 1; });
