import { z } from "zod";
export const driveFileId = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
export const driveResourceKey = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/).nullable();
export const shortcutIcons = ["file", "folder", "sheet", "music", "briefcase", "book"] as const;
export const shortcutColors = ["blue", "green", "amber", "purple", "rose", "neutral"] as const;
const links = z.array(z.uuid()).max(20).refine(ids => new Set(ids).size === ids.length);
export const shortcutInput = z.object({
  id: z.uuid(), expectedVersion: z.coerce.number().int().positive(),
  label: z.string().trim().min(1).max(240), groupId: z.union([z.uuid(), z.literal("")]),
  icon: z.enum(shortcutIcons), color: z.enum(shortcutColors),
  favorite: z.boolean(), showOnHome: z.boolean(),
  sortOrder: z.coerce.number().int().min(0).max(9999), projectIds: links, skillIds: links,
});
export const groupInput = z.object({ id: z.union([z.uuid(), z.literal("")]), expectedVersion: z.coerce.number().int().nonnegative(), name: z.string().trim().min(1).max(120), sortOrder: z.coerce.number().int().min(0).max(9999) });
export const driveFilters = z.object({ q: z.string().trim().max(160).default(""), view: z.enum(["all", "favorites", "recent"]).default("all"), group: z.union([z.uuid(), z.literal("")]).default(""), page: z.coerce.number().int().min(1).max(10000).default(1) });
export function driveHref(fileId: string, mimeType: string, resourceKey?: string | null) {
  driveFileId.parse(fileId);
  const url = new URL(mimeType === "application/vnd.google-apps.folder" ? "https://drive.google.com/drive/folders/" + fileId : "https://drive.google.com/file/d/" + fileId + "/view");
  if (resourceKey) url.searchParams.set("resourcekey", driveResourceKey.parse(resourceKey)!);
  return url.href;
}
export function defaultDriveIcon(mime: string) {
  return mime === "application/vnd.google-apps.folder" ? "folder" : mime === "application/vnd.google-apps.spreadsheet" ? "sheet" : mime.startsWith("audio/") ? "music" : "file";
}
