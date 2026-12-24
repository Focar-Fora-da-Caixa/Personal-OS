import { z } from "zod";
import { pepuOrigin } from "./contracts";
export * from "./contracts";
export const connectInput = z.object({ request: z.uuid(), challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/), scope: z.literal("shortcuts").optional() });
export const tokenInput = z.object({ code: z.string().regex(/^[A-Za-z0-9_-]{43}$/), verifier: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict();
// Only this destination can continue an extension login. No general redirect input.
export function extensionReturnPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/extension/connect?")) return "/";
  try { const url = new URL(value, pepuOrigin); const parsed = connectInput.safeParse(Object.fromEntries(url.searchParams));
    return parsed.success && url.origin === pepuOrigin && url.pathname === "/extension/connect" ? `/extension/connect?${new URLSearchParams({ request: parsed.data.request, challenge: parsed.data.challenge, ...(parsed.data.scope ? { scope: parsed.data.scope } : {}) })}` : "/";
  } catch { return "/"; }
}
