import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import { eq } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";
import { ensureUserDefaults } from "../src/features/settings/bootstrap";

async function main() {
  if (!process.env.DATABASE_URL || !process.env.OWNER_EMAIL) throw new Error("Configure DATABASE_URL e OWNER_EMAIL.");
  const client = await mysql.createConnection({ uri: process.env.DATABASE_URL, timezone: "Z" });
  try {
    const db = drizzle({ client, schema, mode: "default" });
    const [owner] = await db.select().from(schema.user).where(eq(schema.user.email, process.env.OWNER_EMAIL.toLowerCase())).limit(1);
    if (!owner?.emailVerified) throw new Error("Entre com a conta Google autorizada antes do seed.");
    await ensureUserDefaults(db, owner.id);
    console.log("Valores, áreas e preferências preparados sem substituir personalizações.");
  } finally { await client.end(); }
}
main().catch((error: unknown) => { console.error(error instanceof Error && error.message.startsWith("Entre com") ? error.message : "Seed não aplicado. Confira ambiente, conexão e proprietário."); process.exitCode = 1; });
