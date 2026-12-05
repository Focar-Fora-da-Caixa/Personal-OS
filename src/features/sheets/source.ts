import { z } from "zod";
import { DomainError } from "@/lib/domain-error";
import { civilDate } from "@/features/daily/domain";
import { sheetMetadata, sheetsRequest, SheetsApiError } from "./api";
import type { SourceCell, SourceRow, SourceView } from "./source-domain";
const color = z.object({ red: z.number().min(0).max(1).optional(), green: z.number().min(0).max(1).optional(), blue: z.number().min(0).max(1).optional(), alpha: z.number().min(0).max(1).optional() });
const cell = z.object({ formattedValue: z.string().max(10000).optional(), effectiveValue: z.object({ stringValue: z.string().max(10000).optional(), numberValue: z.number().finite().optional(), boolValue: z.boolean().optional(), errorValue: z.object({ type: z.string().optional() }).optional() }).optional(), effectiveFormat: z.object({ backgroundColor: color.optional(), textFormat: z.object({ bold: z.boolean().optional(), foregroundColor: color.optional() }).optional(), numberFormat: z.object({ type: z.string().optional() }).optional() }).optional() });
const group = z.object({ range: z.object({ startIndex: z.number().int().nonnegative(), endIndex: z.number().int().positive() }), depth: z.number().int().nonnegative().optional(), collapsed: z.boolean().optional() });
const responseSchema = z.object({ sheets: z.array(z.object({ properties: z.object({ sheetId: z.number().int(), title: z.string().max(240) }), rowGroups: z.array(group).max(1000).optional(), data: z.array(z.object({ startRow: z.number().optional(), startColumn: z.number().optional(), rowMetadata: z.array(z.object({ hiddenByUser: z.boolean().optional(), hiddenByFilter: z.boolean().optional() })).max(102).optional(), rowData: z.array(z.object({ values: z.array(cell).max(38).optional() })).max(102).optional() })).max(1).optional() })).max(1) });
function rgb(value: z.infer<typeof color> | undefined) {
  if (!value || value.alpha === 0) return undefined;
  return `#${[value.red ?? 0, value.green ?? 0, value.blue ?? 0].map(n => Math.round(n * 255).toString(16).padStart(2,"0")).join("")}`;
}
function displayCell(value: z.infer<typeof cell>): SourceCell {
  const format = value.effectiveFormat, effective = value.effectiveValue;
  let date: string | undefined;
  if (format?.numberFormat?.type === "DATE" && typeof effective?.numberValue === "number" && Number.isInteger(effective.numberValue) && effective.numberValue >= 2 && effective.numberValue <= 109574) {
    const candidate = new Date(Date.UTC(1899,11,30) + effective.numberValue * 86400000).toISOString().slice(0,10);
    if (civilDate.safeParse(candidate).success) date = candidate;
  }
  const error = Boolean(effective?.errorValue);
  const text = value.formattedValue ?? (error ? "Erro na planilha" : effective?.stringValue ?? (effective?.numberValue !== undefined ? String(effective.numberValue) : effective?.boolValue !== undefined ? effective.boolValue ? "VERDADEIRO" : "FALSO" : ""));
  const background = rgb(format?.backgroundColor), foreground = rgb(format?.textFormat?.foregroundColor);
  return { text, background, foreground, bold: format?.textFormat?.bold ?? false, error, date };
}
export async function readOriginalSheet(token: string, fileId: string, sheetId: number, transport: typeof fetch = fetch): Promise<SourceView> {
  const meta = await sheetMetadata(token, fileId, transport), tab = meta.tabs.find(t => t.sheetId === sheetId);
  if (!tab) throw new DomainError("A aba selecionada não está mais disponível. Escolha outra aba.");
  const columns = Math.min(38, tab.gridProperties?.columnCount ?? 38), rows = Math.min(102, tab.gridProperties?.rowCount ?? 102);
  const letter = (n: number): string => n <= 26 ? String.fromCharCode(64+n) : `A${String.fromCharCode(64+n-26)}`;
  const quoted = `'${tab.title.replaceAll("'","''")}'`, range = `${quoted}!A1:${letter(columns)}${rows}`;
  const fields = "sheets(properties(sheetId,title),rowGroups(range(startIndex,endIndex),depth,collapsed),data(startRow,startColumn,rowMetadata(hiddenByUser,hiddenByFilter),rowData(values(formattedValue,effectiveValue,effectiveFormat(backgroundColor,textFormat(bold,foregroundColor),numberFormat)))))";
  const result = responseSchema.parse(await sheetsRequest(fileId, new URLSearchParams({ ranges: range, fields }), token, transport));
  const sheet = result.sheets[0], grid = sheet?.data?.[0];
  if (!sheet || sheet.properties.sheetId !== sheetId || (grid?.startRow ?? 0) !== 0 || (grid?.startColumn ?? 0) !== 0) throw new SheetsApiError(502);
  const all = (grid?.rowData ?? []).map((r, index): SourceRow => ({ index: index+1, hidden: Boolean(grid?.rowMetadata?.[index]?.hiddenByUser || grid?.rowMetadata?.[index]?.hiddenByFilter), cells: Array.from({length: columns}, (_, col) => displayCell(r.values?.[col] ?? {})) }));
  const clipped = Boolean(all[101]?.cells.some(c => c.text) || all.some(r => r.cells[37]?.text));
  const visible = all.slice(0,101).map(r => ({ ...r, cells: r.cells.slice(0,37) }));
  while (visible.length && visible.at(-1)!.cells.every(c => !c.text)) visible.pop();
  let columnCount = 0;
  for (const row of visible) for (let col=0; col<row.cells.length; col++) if (row.cells[col].text) columnCount = Math.max(columnCount,col+1);
  const displayRows = visible.map(r => ({ ...r, cells:r.cells.slice(0,columnCount) }));
  const groups = (sheet.rowGroups ?? []).filter(g => g.range.startIndex < 101 && g.range.endIndex > g.range.startIndex).map(g => ({ id:`${g.range.startIndex}:${g.range.endIndex}:${g.depth ?? 0}`, start:g.range.startIndex, end:Math.min(101,g.range.endIndex), collapsed:g.collapsed ?? false }));
  return { title:meta.title, tabTitle:sheet.properties.title, range:`${quoted}!A1:${letter(Math.min(37,columns))}${Math.min(101,rows)}`, fetchedAt:new Date().toISOString(), rows:displayRows, groups, columnCount, clipped, hasErrors:displayRows.some(r=>r.cells.some(c=>c.error)) };
}
