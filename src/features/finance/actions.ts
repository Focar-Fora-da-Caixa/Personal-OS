"use server";
import { redirect } from "next/navigation";
import { financeContext } from "./context";
import { accountInput, archiveInput, categoryInput, entryInput, transferInput, versionInput } from "./domain";
import { archiveFinanceItem, createTransfer, saveAccount, saveCategory, saveEntry, voidEntry } from "./repository";
import { mutate } from "@/lib/server-action";
import type { ActionState } from "@/features/daily/domain";
export async function saveAccountAction(_state: ActionState, form: FormData) {
  const { db, userId, today } = await financeContext();
  return mutate(async () => { await saveAccount(db, userId, today, accountInput.parse(Object.fromEntries(form))); }, "Conta salva.");
}
export async function saveCategoryAction(_state: ActionState, form: FormData) {
  const { db, userId } = await financeContext();
  return mutate(async () => { await saveCategory(db, userId, categoryInput.parse(Object.fromEntries(form))); }, "Categoria salva.");
}
export async function archiveAccountAction(_state: ActionState, form: FormData) {
  const { db, userId } = await financeContext();
  return mutate(async () => { const input = archiveInput.parse(Object.fromEntries(form)); await archiveFinanceItem(db, userId, "account", input.id, input.expectedVersion, input.operation === "archive"); }, "Conta atualizada; o histórico e o saldo foram preservados.");
}
export async function archiveCategoryAction(_state: ActionState, form: FormData) {
  const { db, userId } = await financeContext();
  return mutate(async () => { const input = archiveInput.parse(Object.fromEntries(form)); await archiveFinanceItem(db, userId, "category", input.id, input.expectedVersion, input.operation === "archive"); }, "Categoria atualizada; os lançamentos foram preservados.");
}
export async function saveEntryAction(_state: ActionState, form: FormData) {
  const { db, userId, today } = await financeContext(); let id = "";
  const result = await mutate(async () => { id = await saveEntry(db, userId, today, entryInput.parse(Object.fromEntries(form))); }, "Lançamento salvo.");
  if (result.status === "success") redirect(`/finance/entries/${id}?saved=1`);
  return result;
}
export async function createTransferAction(_state: ActionState, form: FormData) {
  const { db, userId, today } = await financeContext(); let month = "";
  const result = await mutate(async () => { const input = transferInput.parse(Object.fromEntries(form)); await createTransfer(db, userId, today, input); month = input.occurredOn.slice(0, 7); }, "Transferência registrada nas duas contas.");
  if (result.status === "success") redirect(`/finance?month=${month}&notice=transfer`);
  return result;
}
export async function voidEntryAction(_state: ActionState, form: FormData) {
  const { db, userId } = await financeContext();
  return mutate(async () => { const input = versionInput.parse(Object.fromEntries(form)); await voidEntry(db, userId, input.id, input.expectedVersion); }, "Registro cancelado; o histórico foi preservado.");
}
