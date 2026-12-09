import { PRODUCT_NAME } from "@/lib/product";
import { z } from "zod";
import { CSV_HEADERS, exportPlanMatrix, parsePlanCsv, type ImportRow } from "@/features/finance/plan/domain";
import { DomainError } from "@/lib/domain-error";
export const FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const fileIdInput = z.string().regex(/^[a-zA-Z0-9_-]{10,160}$/);
export const SheetSourceSchema = z.object({ generation: z.number().int(), version: z.number().int(), fileId: fileIdInput, sheetId: z.number().int().nonnegative(), hash: z.string().regex(/^[a-f0-9]{64}$/) });
export type SheetSource = z.infer<typeof SheetSourceSchema>;
export type ExportIntent = { id: string; generation: number; version: number; fileId: string; sheetId: number; title: string; hash: string; complete: boolean; matrix: string[][] };
export const rowsToMatrix = exportPlanMatrix;
export function matrixToRows(matrix: string[][]): ImportRow[] {
  if (matrix[0]?.join(";") !== CSV_HEADERS.join(";")) throw new DomainError(`Esta aba não usa o modelo do ${PRODUCT_NAME}. Exporte o planejamento do app para uma nova aba antes de importar alterações dela.`);
  const csv = matrix.map(row => Array.from({ length: CSV_HEADERS.length }, (_, i) => `"${(row[i] ?? "").replaceAll('"', '""')}"`).join(";")).join("\r\n");
  return parsePlanCsv(csv);
}
