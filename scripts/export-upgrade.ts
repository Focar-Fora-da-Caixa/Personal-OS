import { writeFile } from "node:fs/promises";
import path from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";

// Export a reviewed, incremental SQL update for panels without a shell.
// It checks the exact previous journal before any persistent DDL. The importer
// MUST stop on the first SQL error, because MySQL DDL is not transactional.
const afterIndex = Number(process.argv[2]);
const destination = process.argv[3];
const migrations = readMigrationFiles({ migrationsFolder: "db/migrations" });
if (!Number.isInteger(afterIndex) || afterIndex < 0 || afterIndex >= migrations.length - 1 || !destination?.endsWith(".sql")) {
  throw new Error("Uso: export-upgrade.ts <índice da última migration aplicada> <novo arquivo.sql>");
}
const baseline = migrations.slice(0, afterIndex + 1);
const pending = migrations.slice(afterIndex + 1);
const conditions = baseline.map(migration => `SUM(hash = '${migration.hash}' AND created_at = ${migration.folderMillis}) = 1`).join(" AND ");
const parts = [
  "-- Personal OS: atualização incremental. Faça backup antes de importar.",
  "-- IMPORTANTE: interromper no primeiro erro; não repetir após falha parcial.",
  "-- Sem dados de usuário ou credenciais; preserva todas as tabelas existentes.",
  "SET NAMES utf8mb4;", "SET time_zone = '+00:00';",
  "CREATE TEMPORARY TABLE personal_os_upgrade_guard (ok int NOT NULL CHECK (ok = 1));",
  `INSERT INTO personal_os_upgrade_guard SELECT CASE WHEN COUNT(*) = ${baseline.length} AND ${conditions} THEN 1 ELSE 0 END FROM __drizzle_migrations;`,
  "DROP TEMPORARY TABLE personal_os_upgrade_guard;",
];
for (const migration of pending) {
  if (!/^[a-f0-9]{64}$/.test(migration.hash) || !Number.isSafeInteger(migration.folderMillis)) throw new Error("Metadados inválidos.");
  parts.push(...migration.sql.map(statement => statement.trim()).filter(Boolean));
  parts.push(`INSERT INTO __drizzle_migrations (hash, created_at) VALUES ('${migration.hash}', ${migration.folderMillis});`);
}
writeFile(path.resolve(destination), `${parts.join("\n\n")}\n`, { flag: "wx", mode: 0o600 })
  .then(() => console.log(`Atualização gerada com ${pending.length} migration(s).`))
  .catch(() => { console.error("Não foi possível gravar. Use um novo arquivo de destino."); process.exitCode = 1; });
