import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

// Drizzle scans every metadata file; macOS AppleDouble files on external disks
// are not JSON. Generate on the system temporary disk, then copy real files back.
async function copyFiles(from: string, to: string) {
  await mkdir(to, { recursive: true });
  for (const item of await readdir(from, { withFileTypes: true })) {
    if (item.name.startsWith("._") || item.name === ".DS_Store") continue;
    const source = path.join(from, item.name);
    const destination = path.join(to, item.name);
    if (item.isDirectory()) await copyFiles(source, destination);
    else if (item.isFile()) await writeFile(destination, await readFile(source));
  }
}

async function main() {
  const temporary = await mkdtemp(path.join(tmpdir(), "personal-os-migrations-"));
  const target = path.resolve("db/migrations");
  const staging = path.join(temporary, "migrations");
  await mkdir(target, { recursive: true });
  try {
    await copyFiles(target, staging);
    const result = spawnSync(process.execPath, [path.resolve("node_modules/drizzle-kit/bin.cjs"), "generate", "--dialect=mysql", `--schema=${path.resolve("src/lib/db/schema.ts")}`, "--out=./migrations"], { cwd: temporary, encoding: "utf8" });
    const output = `${result.stdout || ""}${result.stderr || ""}`;
    if (result.error || result.status !== 0 || /\b(?:SyntaxError|Error):/.test(output)) throw new Error(`Drizzle não concluiu a geração. ${output}`);
    process.stdout.write(output);
    await copyFiles(staging, target);
  } finally { await rm(temporary, { recursive: true, force: true }); }
}
main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Falha ao gerar migrations."); process.exitCode = 1; });
