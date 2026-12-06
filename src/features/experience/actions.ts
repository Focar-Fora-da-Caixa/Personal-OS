"use server";
import { revalidatePath } from "next/cache";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { DomainError } from "@/lib/domain-error";
import type { PreferencesFormState } from "@/features/settings/schemas";
import { updateExperience } from "./repository";

async function save(kind: "nickname" | "favorites", data: FormData): Promise<PreferencesFormState> {
  const { user } = await requireUserSession();
  try {
    await updateExperience(getDatabase(), user.id, kind, kind === "nickname" ? Object.fromEntries(data) : { expectedVersion: data.get("expectedVersion"), favorites: data.getAll("favorites").filter(Boolean) });
  } catch (error) { return { status: "error", message: error instanceof DomainError ? error.message : kind === "nickname" ? "Use um apelido de até 40 caracteres." : "Escolha de 1 a 4 atalhos diferentes." }; }
  revalidatePath("/", "layout");
  return { status: "success", message: kind === "nickname" ? "Apelido salvo." : "Atalhos salvos." };
}
export async function saveNickname(_previous: PreferencesFormState, data: FormData) { return save("nickname", data); }
export async function saveFavorites(_previous: PreferencesFormState, data: FormData) { return save("favorites", data); }
