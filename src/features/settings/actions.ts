"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { preferencesInput, type PreferencesFormState } from "./schemas";

export async function savePreferences(_previous: PreferencesFormState, formData: FormData): Promise<PreferencesFormState> {
  const { user } = await requireOwnerSession();
  const parsed = preferencesInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Confira o tema, o fuso horário e o início da semana." };
  const { expectedVersion, ...values } = parsed.data;
  try {
    const [result] = await getDatabase().update(preferences).set({ ...values, version: sql`${preferences.version} + 1` })
      .where(and(eq(preferences.userId, user.id), eq(preferences.version, expectedVersion)));
    if (result.affectedRows !== 1) return { status: "error", message: "As preferências mudaram em outra aba. Recarregue antes de salvar novamente." };
  } catch { return { status: "error", message: "Não foi possível salvar. Suas alterações continuam neste formulário." }; }
  revalidatePath("/", "layout");
  return { status: "success", message: "Preferências salvas." };
}
