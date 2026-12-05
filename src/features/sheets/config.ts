import { z } from "zod";
const pickerSchema = z.object({ apiKey: z.string().trim().min(20).max(200), appId: z.string().regex(/^\d{6,30}$/) });
export function readPickerConfig(env: Record<string, string | undefined> = process.env) {
  return pickerSchema.safeParse({ apiKey: env.GOOGLE_PICKER_API_KEY, appId: env.GOOGLE_PROJECT_NUMBER }).data ?? null;
}
