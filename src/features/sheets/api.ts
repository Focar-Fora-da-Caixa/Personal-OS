import { z } from "zod";
import { DomainError } from "@/lib/domain-error";
import { civilDate } from "@/features/daily/domain";
import { fileIdInput } from "./domain";
export class SheetsApiError extends Error { constructor(public status: number) { super("Sheets request failed"); } }
async function bounded(response: Response) {
  if (!response.body || Number(response.headers.get("content-length")) > 2_000_000) { await response.body?.cancel(); throw new SheetsApiError(413); }
  const reader = response.body.getReader(), chunks: Uint8Array[] = []; let size = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.length; if (size > 2_000_000) throw new SheetsApiError(413); chunks.push(value); } return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown; }
  finally { await reader.cancel().catch(() => {}); }
}
export async function sheetsRequest(fileId: string, query: URLSearchParams, token: string, transport: typeof fetch, body?: unknown) {
  fileIdInput.parse(fileId);
  const url = new URL(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}${body ? ':batchUpdate' : ''}`); url.search = query.toString();
  const response = await transport(url, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15000), redirect: "error", cache: "no-store" });
  if (!response.ok) { await response.body?.cancel(); throw new SheetsApiError(response.status); }
  return bounded(response);
}
const tabSchema = z.object({ sheetId: z.number().int().nonnegative(), title: z.string().max(240), sheetType: z.string().optional(), hidden: z.boolean().optional(), gridProperties: z.object({ rowCount: z.number().int().positive(), columnCount: z.number().int().positive() }).optional() });
const metadataSchema = z.object({ spreadsheetId: z.string(), properties: z.object({ title: z.string().max(240), locale: z.string().optional() }), sheets: z.array(z.object({ properties: tabSchema })).max(100) });
export async function sheetMetadata(token: string, fileId: string, transport: typeof fetch = fetch) {
  const data = metadataSchema.parse(await sheetsRequest(fileId, new URLSearchParams({ fields: "spreadsheetId,properties(title,locale),sheets(properties(sheetId,title,sheetType,hidden,gridProperties(rowCount,columnCount)))" }), token, transport));
  if (data.spreadsheetId !== fileId) throw new SheetsApiError(502);
  return { fileId, title: data.properties.title, tabs: data.sheets.map(s => s.properties).filter(s => !s.hidden && (!s.sheetType || s.sheetType === "GRID")) };
}
const scalar = z.object({ stringValue: z.string().max(10000).optional(), numberValue: z.number().finite().optional(), boolValue: z.boolean().optional(), formulaValue: z.string().optional(), errorValue: z.unknown().optional() });
const cellSchema = z.object({ userEnteredValue: scalar.optional(), effectiveValue: scalar.optional(), effectiveFormat: z.object({ numberFormat: z.object({ type: z.string().optional() }).optional() }).optional() });
const gridSchema = z.object({ sheets: z.array(z.object({ properties: tabSchema, data: z.array(z.object({ startRow: z.number().optional(), startColumn: z.number().optional(), rowData: z.array(z.object({ values: z.array(cellSchema).max(10).optional() })).max(1102).optional() })).max(1).optional() })).max(1) });
function cellText(cell: z.infer<typeof cellSchema>, col: number) {
  if (cell.userEnteredValue?.formulaValue !== undefined || cell.effectiveValue?.errorValue !== undefined) throw new DomainError("Use valores diretos na aba de dados, sem fórmulas ou erros. As fórmulas da sua grade original devem ficar na aba original.");
  const value = cell.effectiveValue ?? cell.userEnteredValue;
  if (!value) return "";
  if (value.stringValue !== undefined) return value.stringValue;
  if (value.boolValue !== undefined && col === 7) return value.boolValue ? "sim" : "nao";
  if (value.numberValue !== undefined) {
    const n = value.numberValue;
    if ([4, 6].includes(col) && cell.effectiveFormat?.numberFormat?.type === "DATE") {
      if (!Number.isInteger(n) || n < 2 || n > 109574) throw new DomainError("Confira as datas da planilha.");
      const date = new Date(Date.UTC(1899, 11, 30) + n * 86400000).toISOString().slice(0, 10); civilDate.parse(date);
      return col === 4 ? date.slice(0, 7) : date;
    }
    if (col === 5 && /^\d+(\.\d{1,2})?$/.test(String(n))) return String(n).replace(".", ",");
    if (col === 8 && Number.isSafeInteger(n) && n >= 0) return String(n);
  }
  throw new DomainError("Confira os tipos das células. Preserve as chaves e os meses como texto e use valores em reais.");
}
export async function readSheetMatrix(token: string, fileId: string, sheetId: number, transport: typeof fetch = fetch) {
  const meta = await sheetMetadata(token, fileId, transport), tab = meta.tabs.find(t => t.sheetId === sheetId);
  if (!tab) throw new DomainError("Esta aba não está mais disponível. Escolha a aba novamente.");
  const range = `'${tab.title.replaceAll("'", "''")}'!A1:${String.fromCharCode(64 + Math.min(10, tab.gridProperties?.columnCount ?? 10))}${Math.min(1102, tab.gridProperties?.rowCount ?? 1102)}`;
  const data = gridSchema.parse(await sheetsRequest(fileId, new URLSearchParams({ ranges: range, fields: "sheets(properties(sheetId,title),data(startRow,startColumn,rowData(values(userEnteredValue,effectiveValue,effectiveFormat(numberFormat)))))" }), token, transport));
  const grid = data.sheets[0]?.data?.[0];
  if (data.sheets[0]?.properties.sheetId !== sheetId || (grid?.startRow ?? 0) !== 0 || (grid?.startColumn ?? 0) !== 0) throw new SheetsApiError(502);
  const matrix = (grid?.rowData ?? []).map(row => Array.from({ length: 10 }, (_, col) => cellText(row.values?.[col] ?? {}, col)));
  if (matrix.some(row => row[9]) || matrix[1101]?.some(Boolean)) throw new DomainError("A aba excede o modelo: use as nove colunas e até 1.100 registros.");
  while (matrix.length && matrix.at(-1)!.every(v => !v)) matrix.pop();
  return { title: meta.title, tabTitle: tab.title, matrix: matrix.map(r => r.slice(0, 9)) };
}
export async function addExportTab(token: string, fileId: string, sheetId: number, title: string, matrix: string[][], transport: typeof fetch = fetch) {
  // One atomic Google request; no mutation retries. The caller reconciles by persisted sheetId.
  await sheetsRequest(fileId, new URLSearchParams(), token, transport, { requests: [
    { addSheet: { properties: { sheetId, title, gridProperties: { rowCount: Math.max(matrix.length + 1, 100), columnCount: 9, frozenRowCount: 1 } } } },
    { updateCells: { start: { sheetId, rowIndex: 0, columnIndex: 0 }, rows: matrix.map(row => ({ values: row.map(text => ({ userEnteredValue: { stringValue: text } })) })), fields: "userEnteredValue" } },
  ] });
}
