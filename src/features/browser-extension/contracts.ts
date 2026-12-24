import identity from "../../../extensions/chrome/identity.json";
import type { GuideSummary } from "@/features/guide/domain";
export const extensionId = identity.id;
export const extensionOrigin = `chrome-extension://${extensionId}`;
export const pepuOrigin = "https://pepuos.com";
export type BrowserShortcut = { id: string; title: string; url: string; folderId: string | null; version: number };
export type BrowserShortcutFolder = { id: string; name: string; version: number };
export type ShortcutCollection = { folders: BrowserShortcutFolder[]; links: BrowserShortcut[] };
export type ExtensionBootstrap = { profile: { id: string; name: string; email: string; theme: "system" | "light" | "dark" }; guide: GuideSummary; capabilities?: { shortcuts: boolean }; shortcuts?: ShortcutCollection };
export function safeBookmarkUrl(value: string): string | null {
  try { const url = new URL(value); return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export function pepuPath(value: string): string {
  return /^\/(?:guide(?:\?|$)|settings(?:\/|$)|$)/.test(value) && !value.includes("\\") ? new URL(value, pepuOrigin).href : pepuOrigin;
}
