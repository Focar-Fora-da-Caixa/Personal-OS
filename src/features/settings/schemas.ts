import { z } from "zod";

export const preferencesInput = z.object({
  theme: z.enum(["system", "light", "dark"]),
  timezone: z.string().max(80).refine((value) => { try { new Intl.DateTimeFormat("pt-BR", { timeZone: value }); return true; } catch { return false; } }, "Selecione um fuso horário válido."),
  weekStartsOn: z.coerce.number().int().min(0).max(6),
  expectedVersion: z.coerce.number().int().positive(),
});

export type PreferencesFormState = { message: string; status: "idle" | "success" | "error" };
