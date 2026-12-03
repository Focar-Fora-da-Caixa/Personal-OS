import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DomainError } from "./domain-error";
import type { ActionState } from "@/features/daily/domain";

export async function mutate(work: () => Promise<void>, message: string): Promise<ActionState> {
  try { await work(); }
  catch (error) {
    return { status: "error", message: error instanceof DomainError ? error.message : error instanceof z.ZodError ? "Confira os campos e tente novamente." : "Não foi possível salvar. Tente novamente; seus campos foram preservados." };
  }
  revalidatePath("/", "layout");
  return { status: "success", message };
}
