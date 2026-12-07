"use server";
import { z } from "zod";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { mutate } from "@/lib/server-action";
import type { ActionState } from "@/features/daily/domain";
import { saveHomeLayout } from "./repository";
export async function saveHomeLayoutAction(_previous: ActionState, data: FormData) {
  const { user } = await requireUserSession();
  return mutate(async () => {
    const raw = z.string().max(8000).parse(data.get("layout"));
    await saveHomeLayout(getDatabase(), user.id, { expectedVersion: data.get("expectedVersion"), layout: JSON.parse(raw) });
  }, "Home salva.");
}
