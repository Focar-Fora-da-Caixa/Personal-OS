import { build } from "esbuild";
import { mkdir, readFile, writeFile, copyFile, rm } from "node:fs/promises";
const identity = JSON.parse(await readFile("extensions/chrome/identity.json", "utf8"));
const outdir = "extensions/chrome/dist";
await rm(outdir, { recursive: true, force: true }); await mkdir(`${outdir}/icons`, { recursive: true });
await build({ entryPoints: { newtab: "extensions/chrome/src/newtab.tsx", background: "extensions/chrome/src/background.ts" }, outdir, bundle: true, format: "esm", platform: "browser", target: "chrome120", jsx: "automatic", minify: true, sourcemap: false, define: { "process.env.NODE_ENV": '"production"' }, metafile: true }).then(async result => {
  const forbidden = Object.keys(result.metafile.inputs).filter(input => /node_modules\/(?:next|mysql2|better-auth|drizzle-orm)\//.test(input));
  if (forbidden.length) throw new Error("Server or Next runtime found in extension bundle");
});
await copyFile("extensions/chrome/newtab.html", `${outdir}/newtab.html`);
for (const size of [192, 512]) await copyFile(`public/icons/icon-${size}.png`, `${outdir}/icons/icon-${size}.png`);
await writeFile(`${outdir}/manifest.json`, JSON.stringify({ manifest_version: 3, name: "Pepu OS — Nova aba", description: "Seus atalhos pessoais, favoritos do Chrome e o próximo passo do seu Pepu.", version: "0.2.0", minimum_chrome_version: "120", key: identity.key, permissions: ["storage", "favicon"], optional_permissions: ["bookmarks"], host_permissions: ["https://pepuos.com/*"], chrome_url_overrides: { newtab: "newtab.html" }, background: { service_worker: "background.js", type: "module" }, externally_connectable: { matches: ["https://pepuos.com/*"] }, icons: { 128: "icons/icon-192.png" }, content_security_policy: { extension_pages: "script-src 'self'; object-src 'none'; connect-src https://pepuos.com; img-src 'self' data:; style-src 'self'; base-uri 'none'" } }, null, 2));
console.log(`Extension built: ${outdir} (ID ${identity.id})`);
