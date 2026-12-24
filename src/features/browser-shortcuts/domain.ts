import { z } from "zod";
import { safeBookmarkUrl } from "@/features/browser-extension/contracts";
const record = { id: z.uuid(), expectedVersion: z.number().int().min(0).max(2147483646) };
export const shortcutCommand = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("save-link"), ...record, title: z.string().trim().min(1).max(120), url: z.string().trim().max(2048).refine(value => !!safeBookmarkUrl(value) && new URL(value).href.length <= 2048, "Use um endereço http ou https sem credenciais."), folderId: z.uuid().nullable() }).strict(),
  z.object({ operation: z.literal("save-folder"), ...record, name: z.string().trim().min(1).max(120) }).strict(),
  z.object({ operation: z.enum(["remove-link", "remove-folder"]), ...record }).strict(),
]);
