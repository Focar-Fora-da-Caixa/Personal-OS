import { randomUUID } from "node:crypto";
import { and, asc, eq, lt, or } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import { MAX_PLAN_LINES, storedRows, type ImportRow } from "./domain";
import type { z } from "zod";
import type { lineInput, valueInput, editLineInput } from "./domain";
type Database = MySql2Database<typeof s>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];
const stale = () => new DomainError("O planejamento mudou. Recarregue ou gere uma nova prévia antes de salvar.");
async function lock(tx: Tx, userId: string) {
  const [owner] = await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
  if (!owner) throw new DomainError("Entre novamente para continuar.");
}
export async function readPlanSnapshot(tx: Tx, userId: string) {
  const lines = await tx.select().from(s.financePlanLines).where(eq(s.financePlanLines.userId, userId)).orderBy(asc(s.financePlanLines.createdAt), asc(s.financePlanLines.id));
  const values = await tx.select().from(s.financePlanValues).where(eq(s.financePlanValues.userId, userId));
  return { lines, values };
}
export function readPlan(db: Database, userId: string) { return db.transaction(tx => readPlanSnapshot(tx, userId), { isolationLevel: "repeatable read", accessMode: "read only" }); }
export async function createPlanLine(db: Database, userId: string, input: z.infer<typeof lineInput>) {
  await db.transaction(async tx => {
    await lock(tx, userId);
    const lines = await tx.select().from(s.financePlanLines).where(eq(s.financePlanLines.userId, userId));
    const existing = lines.find(l => l.id === input.id);
    if (existing) { if (existing.name === input.name && existing.groupName === input.groupName && existing.kind === input.kind) return; throw stale(); }
    if (lines.length >= MAX_PLAN_LINES) throw new DomainError("O limite inicial é de 100 linhas por pessoa.");
    await tx.insert(s.financePlanLines).values({ ...input, userId, externalKey: input.id });
  });
}
export async function editPlanLine(db: Database, userId: string, input: z.infer<typeof editLineInput>) {
  await db.transaction(async tx => {
    await lock(tx, userId);
    const [line] = await tx.select().from(s.financePlanLines).where(and(eq(s.financePlanLines.userId, userId), eq(s.financePlanLines.id, input.id)));
    if (!line || line.kind !== input.kind) throw stale();
    if (line.name === input.name && line.groupName === input.groupName) return;
    if (line.name !== input.previousName || line.groupName !== input.previousGroupName) throw stale();
    await tx.update(s.financePlanLines).set({ name: input.name, groupName: input.groupName }).where(and(eq(s.financePlanLines.userId, userId), eq(s.financePlanLines.id, line.id)));
  });
}
export async function removeEmptyLine(db: Database, userId: string, id: string) {
  await db.transaction(async tx => {
    await lock(tx, userId);
    const data = await readPlanSnapshot(tx, userId);
    if (!data.lines.some(l => l.id === id)) throw new DomainError("Este item não está disponível.");
    if (data.values.some(v => v.lineId === id && v.amountMinor !== null)) throw new DomainError("Este item tem valores. Retire os valores de todos os meses antes de remover o item.");
    await tx.delete(s.financePlanValues).where(and(eq(s.financePlanValues.userId, userId), eq(s.financePlanValues.lineId, id)));
    await tx.delete(s.financePlanLines).where(and(eq(s.financePlanLines.userId, userId), eq(s.financePlanLines.id, id)));
  });
}
export async function savePlanValue(db: Database, userId: string, input: z.infer<typeof valueInput>) {
  await db.transaction(async tx => {
    await lock(tx, userId);
    const data = await readPlanSnapshot(tx, userId);
    if (!data.lines.some(l => l.id === input.lineId)) throw new DomainError("Este item não está disponível.");
    const existing = data.values.find(v => v.lineId === input.lineId && v.month === `${input.month}-01`);
    if ((existing?.version ?? 0) !== input.expectedVersion) throw stale();
    const values = { amountMinor: input.amountMinor, dueOn: input.dueOn, paid: input.paid };
    if (existing) await tx.update(s.financePlanValues).set({ ...values, version: existing.version + 1 }).where(and(eq(s.financePlanValues.userId, userId), eq(s.financePlanValues.id, existing.id)));
    else { if (data.values.length >= 1000) throw new DomainError("O limite inicial é de 1.000 valores mensais por pessoa."); await tx.insert(s.financePlanValues).values({ ...values, id: randomUUID(), userId, lineId: input.lineId, month: `${input.month}-01` }); }
  });
}
type Snapshot = Awaited<ReturnType<typeof readPlan>>;
const sameValue = (a: Snapshot["values"][number], b: ImportRow) => a.amountMinor === b.amountMinor && a.dueOn === b.dueOn && a.paid === b.paid;
export function compareImport(data: Snapshot, rows: ImportRow[]) {
  let added = 0, updated = 0, unchanged = 0;
  const conflicts: string[] = [], warnings: string[] = [], newKeys = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const line = data.lines.find(l => l.externalKey === row.key);
    if (!line) { newKeys.add(row.key); if (data.lines.some(l => l.name === row.name && l.groupName === row.groupName && l.kind === row.kind)) warnings.push(`Registro ${index + 2}: já existe um item com o mesmo nome e outra chave. Confira se é o mesmo compromisso.`); }
    if (line && (line.name !== row.name || line.groupName !== row.groupName || line.kind !== row.kind)) { conflicts.push(`Registro ${index + 2}: a chave já pertence a outro nome, grupo ou tipo.`); continue; }
    const value = line && data.values.find(v => v.lineId === line.id && v.month === `${row.month}-01`);
    if ((value && sameValue(value, row)) || (!value && row.amountMinor === null && row.expectedVersion === 0)) { unchanged++; continue; }
    if ((value?.version ?? 0) !== row.expectedVersion) { conflicts.push(`Registro ${index + 2}: versão desatualizada. Exporte novamente antes de alterar este valor.`); continue; }
    if (value) updated++; else added++;
  }
  if (data.lines.length + newKeys.size > MAX_PLAN_LINES) conflicts.push("A importação excede o limite de 100 linhas.");
  if (data.values.length + added > 1000) conflicts.push("A importação excede o limite de 1.000 valores mensais.");
  return { added, updated, unchanged, conflicts, warnings, newLines: newKeys.size };
}
export async function createImportPreview(db: Database, userId: string, rows: ImportRow[], source?: import("@/features/sheets/domain").SheetSource) {
  storedRows.parse(rows);
  return db.transaction(async tx => {
    await lock(tx, userId);
    await tx.delete(s.financePlanImports).where(and(eq(s.financePlanImports.userId, userId), or(lt(s.financePlanImports.expiresAt, new Date()), eq(s.financePlanImports.status, "preview"))));
    if (source) await verifySource(tx, userId, source);
    const data = await readPlanSnapshot(tx, userId), comparison = compareImport(data, rows), id = randomUUID();
    if (comparison.conflicts.length) throw new DomainError(comparison.conflicts.slice(0, 3).join(" "));
    await tx.insert(s.financePlanImports).values({ id, userId, payload: rows, source: source ?? null, expiresAt: new Date(Date.now() + 30 * 60000) });
    return id;
  });
}
export async function readImportPreview(db: Database, userId: string, id: string) {
  return db.transaction(async tx => {
    const [run] = await tx.select().from(s.financePlanImports).where(and(eq(s.financePlanImports.userId, userId), eq(s.financePlanImports.id, id)));
    if (!run || run.status !== "preview" || run.expiresAt <= new Date()) return null;
    const rows = storedRows.parse(run.payload);
    return { id: run.id, rows, source: run.source, ...compareImport(await readPlanSnapshot(tx, userId), rows) };
  }, { isolationLevel: "repeatable read", accessMode: "read only" });
}
export async function applyImport(db: Database, userId: string, id: string, verifiedSource?: import("@/features/sheets/domain").SheetSource) {
  await db.transaction(async tx => {
    await lock(tx, userId);
    const [run] = await tx.select().from(s.financePlanImports).where(and(eq(s.financePlanImports.userId, userId), eq(s.financePlanImports.id, id)));
    if (!run) throw new DomainError("Esta prévia não está disponível. Envie o arquivo novamente.");
    if (run.status === "applied") return;
    if (run.source) { if (!verifiedSource || JSON.stringify(verifiedSource) !== JSON.stringify(run.source)) throw stale(); await verifySource(tx, userId, run.source); }
    if (run.expiresAt <= new Date()) throw new DomainError("A prévia expirou. Envie o arquivo novamente.");
    const rows = storedRows.parse(run.payload), data = await readPlanSnapshot(tx, userId), comparison = compareImport(data, rows);
    if (comparison.conflicts.length) throw stale();
    for (const row of rows) {
      let line = data.lines.find(l => l.externalKey === row.key);
      if (!line) { const record = { id: randomUUID(), userId, externalKey: row.key, name: row.name, groupName: row.groupName, kind: row.kind }; await tx.insert(s.financePlanLines).values(record); line = { ...record, createdAt: new Date(), updatedAt: new Date() }; data.lines.push(line); }
      const existing = data.values.find(v => v.lineId === line.id && v.month === `${row.month}-01`);
      if ((existing && sameValue(existing, row)) || (!existing && row.amountMinor === null)) continue;
      const values = { amountMinor: row.amountMinor, dueOn: row.dueOn, paid: row.paid };
      if (existing) await tx.update(s.financePlanValues).set({ ...values, version: existing.version + 1 }).where(and(eq(s.financePlanValues.userId, userId), eq(s.financePlanValues.id, existing.id)));
      else await tx.insert(s.financePlanValues).values({ ...values, id: randomUUID(), userId, lineId: line.id, month: `${row.month}-01` });
    }
    await tx.update(s.financePlanImports).set({ status: "applied", payload: [] }).where(and(eq(s.financePlanImports.userId, userId), eq(s.financePlanImports.id, id)));
  });
}
export function rowsForExport(data: Snapshot, emptyMonth = new Date().toISOString().slice(0, 7)): ImportRow[] {
  const empty: ImportRow[] = data.lines.filter(l => !data.values.some(v => v.lineId === l.id)).map(l => ({ key: l.externalKey, name: l.name, groupName: l.groupName, kind: l.kind, month: emptyMonth, amountMinor: null, dueOn: null, paid: false, expectedVersion: 0 }));
  return [...empty, ...data.values.map(v => { const line = data.lines.find(l => l.id === v.lineId)!; return { key: line.externalKey, name: line.name, groupName: line.groupName, kind: line.kind, month: v.month.slice(0, 7), amountMinor: v.amountMinor, dueOn: v.dueOn, paid: v.paid, expectedVersion: v.version }; })].sort((a, b) => a.key.localeCompare(b.key) || a.month.localeCompare(b.month));
}

async function verifySource(tx: Tx, userId: string, source: import("@/features/sheets/domain").SheetSource) {
  const [connection] = await tx.select().from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.userId, userId)).for("update");
  const [binding] = await tx.select().from(s.googleSheetBindings).where(eq(s.googleSheetBindings.userId, userId));
  if (!connection || connection.state !== "active" || connection.generation !== source.generation || connection.version !== source.version || binding?.spreadsheetId !== source.fileId || binding.sheetId !== source.sheetId) throw stale();
}
