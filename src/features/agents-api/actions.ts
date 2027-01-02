"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { AgentError } from "./domain";
import { issueAgentToken, revokeAgentToken } from "./auth";
export async function createPersonalToken(form: FormData) {
  const { user } = await requireUserSession();
  if (form.get("account_id") !== user.id) return { token: "", error: "A conta mudou. Recarregue a tela antes de gerar um token." };
  try {
    const result = await issueAgentToken(getDatabase(), user.id, { name: form.get("name"), days: form.get("days"), canWrite: form.get("write") === "yes", canReadJournal: form.get("journal") === "yes", canFinance: form.get("finance") === "yes" });
    revalidatePath("/settings/assistants"); return { token: result.token, error: "" };
  } catch (error) { return { token: "", error: error instanceof AgentError ? error.message : "Não foi possível gerar. Confira os campos e tente novamente." }; }
}
export async function revokePersonalToken(form: FormData) {
  const { user } = await requireUserSession();
  if (form.get("account_id") !== user.id) redirect("/settings/assistants");
  await revokeAgentToken(getDatabase(), user.id, z.uuid().parse(form.get("id"))); revalidatePath("/settings/assistants");
}
