import { writeFile } from "node:fs/promises";
import path from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";

const destination = process.argv[2];
if (!destination?.endsWith(".sql")) {
  throw new Error("Informe o arquivo .sql de destino. Execute somente em um banco novo e vazio.");
}

const migrations = readMigrationFiles({ migrationsFolder: "db/migrations" });
const parts = [
  "-- Personal OS: bootstrap para banco NOVO E VAZIO, selecionado pelo administrador.",
  "-- Não contém dados de usuário, credenciais ou instrução CREATE DATABASE.",
  "-- Em caso de erro, interrompa a importação; DDL MySQL não é atômico.",
  "SET NAMES utf8mb4;",
  "SET time_zone = '+00:00';",
  // Deliberately no IF NOT EXISTS: an existing journal must stop the import.
  "CREATE TABLE `__drizzle_migrations` (`id` serial PRIMARY KEY, `hash` text NOT NULL, `created_at` bigint);",
];

for (const migration of migrations) {
  if (!/^[a-f0-9]{64}$/.test(migration.hash) || !Number.isSafeInteger(migration.folderMillis)) {
    throw new Error("Metadados inválidos na migration.");
  }
  parts.push(...migration.sql.map((statement) => statement.trim()).filter(Boolean));
  parts.push(`INSERT INTO \`__drizzle_migrations\` (\`hash\`, \`created_at\`) VALUES ('${migration.hash}', ${migration.folderMillis});`);
}

writeFile(path.resolve(destination), parts.join("\n\n") + "\n", { flag: "wx", mode: 0o600 })
  .then(() => console.log(`Bootstrap gerado com ${migrations.length} migrations, sem dados pessoais.`))
  .catch(() => { console.error("Não foi possível gravar. Use um caminho novo para evitar sobrescrever arquivos."); process.exitCode = 1; });
