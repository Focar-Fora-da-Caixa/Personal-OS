import { checksum, jsonExport, rowsCsv, type AccountExport } from "./domain";
import { zipFiles } from "./zip";

export function csvArchive(value: AccountExport) {
  const datasets = { profile: [value.profile], ...value.datasets };
  const csvFiles = Object.entries(datasets).map(([name, rows]) => ({ name: `${name}.csv`, content: rowsCsv(rows) }));
  const files = [{ name: "account.json", content: jsonExport(value) }, ...csvFiles];
  const manifest = { format: value.format, formatVersion: value.formatVersion, exportedAt: value.exportedAt, ownerId: value.profile.id, counts: { profile: 1, ...value.counts }, excluded: value.excluded, notes: ["JSON é o formato completo para preservação de tipos e valores.", "CSV usa UTF-8 e ponto e vírgula; objetos são JSON dentro da célula. Células semelhantes a fórmulas recebem apóstrofo.", "Datas civis permanecem YYYY-MM-DD; instantes são UTC em ISO 8601. Campos monetários Minor são centavos como texto.", "Exportação de dados não substitui backup/restauração do banco. Integrações precisam ser autorizadas novamente."], files: files.map(file => ({ name: file.name, sha256: checksum(file.content), bytes: Buffer.byteLength(file.content) })), jsonSha256: checksum(jsonExport(value)) };
  return zipFiles([{ name: "manifest.json", content: JSON.stringify(manifest, null, 2) }, ...files]);
}
