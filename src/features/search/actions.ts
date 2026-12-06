"use server";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { searchInput, type SearchState } from "./domain";
import { searchAccount } from "./repository";

export async function searchAction(_previous: SearchState, data: FormData): Promise<SearchState> {
  const { user } = await requireUserSession();
  const parsed = searchInput.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { status: "error", message: "Use de 2 a 160 caracteres e confira os filtros.", groups: [] };
  try { return { status: "success", message: "", filters: parsed.data, groups: await searchAccount(getDatabase(), user.id, parsed.data) }; }
  catch { return { status: "error", message: "Não foi possível buscar agora. Tente novamente.", groups: [] }; }
}
