import { PRODUCT_NAME } from "@/lib/product";
import { randomInt, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import type { Database } from "@/lib/google/connection-store";
import type { AppConfig } from "@/lib/env";
import { digest } from "@/features/calendar/crypto";
import { DomainError } from "@/lib/domain-error";
import { readPlanSnapshot, rowsForExport, createImportPreview, readImportPreview, applyImport } from "@/features/finance/plan/repository";
import { sheetMetadata, readSheetMatrix, addExportTab, SheetsApiError } from "./api";
import { sheetsConnection as connection } from "./connection";
import { rowsToMatrix, matrixToRows, type ExportIntent, type SheetSource } from "./domain";
const changed = () => new DomainError("A conexão ou o arquivo mudou. Recarregue antes de continuar.");
const unavailable = (error: unknown) => error instanceof DomainError ? error : new DomainError(error instanceof SheetsApiError && [403,404].includes(error.status) ? "Sem acesso à planilha. Escolha o arquivo novamente e confira se ele continua disponível para sua conta." : error instanceof SheetsApiError && error.status === 413 ? "Esta consulta ultrapassou o limite de dados. Consulte uma aba menor ou abra o arquivo no Google Sheets." : "Não foi possível consultar o Google Sheets. Tente novamente em instantes.");
export async function readSheets<T>(db: Database, config: AppConfig, userId: string, read: (token: string) => Promise<T>) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const grant = await connection.token(db, config, userId);
    try { const data = await read(grant.token); await connection.assertConnection(db, userId, grant.generation, grant.version); return { data, generation: grant.generation, version: grant.version }; }
    catch (error) {
      if (error instanceof SheetsApiError && error.status === 401) { if (!attempt) { await connection.invalidateAccess(db, userId, grant.generation); continue; } await connection.rejectAccess(db, userId, grant.generation); }
      throw unavailable(error);
    }
  }
  throw changed();
}
export async function getBinding(db: Pick<Database, "select">, userId: string) { const [row] = await db.select().from(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, userId)); return row; }
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
async function ownerAndConnection(tx: Tx, userId: string) {
  await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  const [row] = await tx.select().from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.userId, userId)).for("update");
  if (!row || row.state !== "active") throw changed(); return row;
}
export async function selectFile(db: Database, config: AppConfig, userId: string, fileId: string, expectedVersion: number, transport: typeof fetch = fetch) {
  const result = await readSheets(db, config, userId, token => sheetMetadata(token, fileId, transport));
  if (result.version !== expectedVersion) throw changed();
  await db.transaction(async tx => {
    const row = await ownerAndConnection(tx, userId), previous = await getBinding(tx, userId);
    if (row.generation !== result.generation || row.version !== result.version) throw changed();
    if (previous?.exportIntent && !previous.exportIntent.complete) throw new DomainError("Retome a exportação pendente antes de trocar de arquivo.");
    await tx.delete(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, userId));
    await tx.insert(s.googleSheetBindings).values({ userId, spreadsheetId: fileId, title: result.data.title });
    await tx.update(s.googleSheetsConnections).set({ version: row.version + 1 }).where(eq(s.googleSheetsConnections.userId, userId));
  });
}
export async function selectTab(db: Database, config: AppConfig, userId: string, sheetId: number, expectedVersion: number, transport: typeof fetch = fetch) {
  const binding = await getBinding(db, userId); if (!binding) throw changed();
  const result = await readSheets(db, config, userId, token => sheetMetadata(token, binding.spreadsheetId, transport));
  const tab = result.data.tabs.find(t => t.sheetId === sheetId);
  if (!tab || result.version !== expectedVersion) throw changed();
  await db.transaction(async tx => {
    const row = await ownerAndConnection(tx, userId), current = await getBinding(tx, userId);
    if (row.generation !== result.generation || row.version !== result.version || current?.spreadsheetId !== binding.spreadsheetId || (current.exportIntent && !current.exportIntent.complete)) throw changed();
    await tx.update(s.googleSheetBindings).set({ sheetId, sheetTitle: tab.title }).where(eq(s.googleSheetBindings.userId, userId));
    await tx.update(s.googleSheetsConnections).set({ version: row.version + 1 }).where(eq(s.googleSheetsConnections.userId, userId));
  });
}
export async function prepareSheetPreview(db: Database, config: AppConfig, userId: string, transport: typeof fetch = fetch) {
  const binding = await getBinding(db, userId); if (!binding || binding.sheetId === null) throw new DomainError("Escolha uma aba de dados primeiro.");
  const result = await readSheets(db, config, userId, token => readSheetMatrix(token, binding.spreadsheetId, binding.sheetId!, transport));
  const source: SheetSource = { generation: result.generation, version: result.version, fileId: binding.spreadsheetId, sheetId: binding.sheetId, hash: digest(JSON.stringify(result.data.matrix)) };
  return createImportPreview(db, userId, matrixToRows(result.data.matrix), source);
}
export async function applySheetPreview(db: Database, config: AppConfig, userId: string, id: string, transport: typeof fetch = fetch) {
  const run = await readImportPreview(db, userId, id); if (!run?.source) throw new DomainError("A prévia não está mais disponível. Leia a aba novamente.");
  const source = run.source;
  const result = await readSheets(db, config, userId, token => readSheetMatrix(token, source.fileId, source.sheetId, transport));
  if (result.generation !== source.generation || result.version !== source.version || digest(JSON.stringify(result.data.matrix)) !== source.hash) throw new DomainError("A planilha mudou desde a prévia. Leia a aba novamente antes de importar.");
  await applyImport(db, userId, id, source);
}
export async function exportCopy(db: Database, config: AppConfig, userId: string, requestId: string, expectedVersion: number, month: string, transport: typeof fetch = fetch) {
  const intent = await db.transaction(async tx => {
    const row = await ownerAndConnection(tx, userId), binding = await getBinding(tx, userId); if (!binding) throw changed();
    const existing = binding.exportIntent;
    if (existing?.id === requestId) {
      if (existing.generation === row.generation) return existing;
      if (row.version !== expectedVersion) throw changed();
      const adopted = { ...existing, generation: row.generation, version: row.version };
      await tx.update(s.googleSheetBindings).set({ exportIntent: adopted }).where(eq(s.googleSheetBindings.userId, userId)); return adopted;
    }
    if (row.version !== expectedVersion || (existing && !existing.complete)) throw changed();
    const matrix = rowsToMatrix(rowsForExport(await readPlanSnapshot(tx, userId), month));
    if (matrix.length < 2) throw new DomainError("Preencha ou importe seu planejamento no app antes de exportar uma cópia.");
    const next: ExportIntent = { id: requestId, generation: row.generation, version: row.version, fileId: binding.spreadsheetId, sheetId: randomInt(1, 2_000_000_000), title: `${PRODUCT_NAME} ${new Date().toISOString().slice(0,16).replace('T',' ')} ${randomUUID().slice(0,6)}`, matrix, hash: digest(JSON.stringify(matrix)), complete: false };
    await tx.update(s.googleSheetBindings).set({ exportIntent: next }).where(eq(s.googleSheetBindings.userId, userId)); return next;
  });
  if (intent.complete) return;
  try {
    const grant = await connection.token(db, config, userId);
    if (grant.generation !== intent.generation || grant.version !== intent.version) throw changed();
    const meta = await sheetMetadata(grant.token, intent.fileId, transport);
    if (!meta.tabs.some(t => t.sheetId === intent.sheetId)) {
      await connection.assertConnection(db, userId, intent.generation, intent.version);
      await addExportTab(grant.token, intent.fileId, intent.sheetId, intent.title, intent.matrix, transport);
    }
    const remote = await readSheetMatrix(grant.token, intent.fileId, intent.sheetId, transport);
    if (digest(JSON.stringify(remote.matrix)) !== intent.hash) throw new DomainError("A aba de exportação tem conteúdo diferente. Confira-a no Google Sheets; nenhum conteúdo será sobrescrito.");
    await db.transaction(async tx => {
      const row = await ownerAndConnection(tx, userId), binding = await getBinding(tx, userId);
      if (binding?.exportIntent?.id === intent.id && binding.exportIntent.complete) return;
      if (row.generation !== intent.generation || row.version !== intent.version || binding?.spreadsheetId !== intent.fileId || binding.exportIntent?.id !== intent.id) throw changed();
      await tx.update(s.googleSheetBindings).set({ sheetId: intent.sheetId, sheetTitle: intent.title, exportIntent: { ...intent, matrix: [], complete: true } }).where(eq(s.googleSheetBindings.userId, userId));
      await tx.update(s.googleSheetsConnections).set({ version: row.version + 1 }).where(eq(s.googleSheetsConnections.userId, userId));
    });
  } catch (error) { throw error instanceof DomainError ? error : new DomainError("Não foi possível confirmar a exportação. Use Retomar exportação para conferir a mesma aba sem criar outra cópia."); }
}

export async function originalSheetView(db: Database, config: AppConfig, userId: string, transport: typeof fetch = fetch) {
  const binding = await getBinding(db,userId);
  if (!binding || binding.sheetId === null) throw new DomainError("Escolha o arquivo e a aba original em Google Sheets para visualizar.");
  const { readOriginalSheet } = await import("./source");
  const result = await readSheets(db,config,userId,token=>readOriginalSheet(token,binding.spreadsheetId,binding.sheetId!,transport));
  const current = await getBinding(db,userId);
  if (current?.spreadsheetId!==binding.spreadsheetId || current.sheetId!==binding.sheetId) throw changed();
  await connection.assertConnection(db,userId,result.generation,result.version);
  return { ...result.data, fileId:binding.spreadsheetId, sheetId:binding.sheetId };
}
