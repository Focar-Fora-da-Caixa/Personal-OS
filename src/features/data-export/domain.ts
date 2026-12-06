import { createHash } from "node:crypto";

export const EXPORT_VERSION = 1;
export const MAX_EXPORT_BYTES = 20 * 1024 * 1024;
export const MAX_EXPORT_ROWS = 100000;
export type ExportRows = Record<string, unknown>[];
export type AccountExport = { format: "personal-os-account"; formatVersion: number; exportedAt: string; profile: { id: string; name: string; email: string; createdAt: Date }; datasets: Record<string, ExportRows>; counts: Record<string, number>; excluded: string[] };
export function jsonExport(value: AccountExport) { return JSON.stringify(value, null, 2); }
export function checksum(value: string | Uint8Array) { return createHash("sha256").update(value).digest("hex"); }
function csvCell(value: unknown) {
  let text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/^[\s\uFEFF]*[=+\-@]/u.test(text) || /^[\t\r\n]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
export function rowsCsv(rows: ExportRows) {
  const columns = [...new Set(rows.flatMap(row => Object.keys(row)))];
  return "\uFEFF" + [columns.map(csvCell).join(";"), ...rows.map(row => columns.map(key => csvCell(row[key])).join(";"))].join("\r\n") + "\r\n";
}
