"use server";
import { z } from "zod";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { revalidatePath } from "next/cache";
import { authorizeExtension, revokeExtensionSession } from "./repository";
export async function approveExtension(input: unknown) {
  const session = await requireUserSession();
  try { return { grant: await authorizeExtension(getDatabase(), session.user.id, input), error: "" }; }
  catch { return { grant: null, error: "Não foi possível conectar. Reinicie pela extensão ou aguarde dois minutos." }; }
}
export async function revokeExtension(form: FormData) {
  const session = await requireUserSession();
  await revokeExtensionSession(getDatabase(), session.user.id, z.uuid().parse(form.get("id")));
  revalidatePath("/settings/extension");
}
