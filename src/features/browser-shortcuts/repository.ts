import { and, asc, eq, gt, sql } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type { z } from "zod";
import * as s from "@/lib/db/schema";
import { DomainError } from "@/lib/domain-error";
import type { ShortcutCollection } from "@/features/browser-extension/contracts";
import type { shortcutCommand } from "./domain";
type Database = MySql2Database<typeof s>;
const conflict = () => new DomainError("Este item mudou em outra aba. Atualize a lista e reabra a edição.");
export async function readBrowserShortcuts(db: Pick<Database, "select">, userId: string): Promise<ShortcutCollection> {
  const folders = await db.select({ id: s.browserShortcutFolders.id, name: s.browserShortcutFolders.name, version: s.browserShortcutFolders.version }).from(s.browserShortcutFolders).where(eq(s.browserShortcutFolders.userId, userId)).orderBy(asc(s.browserShortcutFolders.createdAt), asc(s.browserShortcutFolders.id));
  const links = await db.select({ id: s.browserShortcuts.id, title: s.browserShortcuts.title, url: s.browserShortcuts.url, folderId: s.browserShortcuts.folderId, version: s.browserShortcuts.version }).from(s.browserShortcuts).where(eq(s.browserShortcuts.userId, userId)).orderBy(asc(s.browserShortcuts.createdAt), asc(s.browserShortcuts.id));
  return { folders, links };
}
export async function changeBrowserShortcuts(db: Database, userId: string, sessionId: string, input: z.infer<typeof shortcutCommand>, now = new Date()) {
  return db.transaction(async tx => {
    // Recheck after body parsing and lock through commit. Revocation cannot race a write.
    const [grant] = await tx.select({ id: s.extensionSessions.id }).from(s.extensionSessions).where(and(eq(s.extensionSessions.id, sessionId), eq(s.extensionSessions.userId, userId), eq(s.extensionSessions.manageShortcuts, true), gt(s.extensionSessions.expiresAt, now))).for("update");
    if (!grant) throw new DomainError("Reconecte a extensão para gerenciar seus atalhos.");
    await tx.select({ id: s.user.id }).from(s.user).where(eq(s.user.id, userId)).for("update");
    const collection = await readBrowserShortcuts(tx, userId);
    const link = collection.links.find(row => row.id === input.id), folder = collection.folders.find(row => row.id === input.id);
    if (input.operation === "save-link") {
      if (input.folderId && !collection.folders.some(row => row.id === input.folderId)) throw new DomainError("Escolha uma pasta da sua conta.");
      const values = { title: input.title, url: new URL(input.url).href, folderId: input.folderId };
      if (link) {
        if (input.expectedVersion === 0 && link.version === 1 && link.title === values.title && link.url === values.url && link.folderId === values.folderId) return collection;
        if (link.version !== input.expectedVersion) throw conflict();
        await tx.update(s.browserShortcuts).set({ ...values, version: link.version + 1 }).where(and(eq(s.browserShortcuts.id, input.id), eq(s.browserShortcuts.userId, userId)));
      } else {
        if (input.expectedVersion !== 0) throw conflict();
        if (collection.links.length >= 500) throw new DomainError("Você já tem 500 atalhos. Remova um antes de adicionar outro.");
        await tx.insert(s.browserShortcuts).values({ id: input.id, userId, ...values });
      }
    } else if (input.operation === "save-folder") {
      if (folder) {
        if (input.expectedVersion === 0 && folder.version === 1 && folder.name === input.name) return collection;
        if (folder.version !== input.expectedVersion) throw conflict();
        await tx.update(s.browserShortcutFolders).set({ name: input.name, version: folder.version + 1 }).where(and(eq(s.browserShortcutFolders.id, input.id), eq(s.browserShortcutFolders.userId, userId)));
      } else {
        if (input.expectedVersion !== 0) throw conflict();
        if (collection.folders.length >= 50) throw new DomainError("Você já tem 50 pastas. Remova uma antes de adicionar outra.");
        await tx.insert(s.browserShortcutFolders).values({ id: input.id, userId, name: input.name });
      }
    } else if (input.operation === "remove-link") {
      if (!link || input.expectedVersion !== link.version) throw conflict();
      await tx.delete(s.browserShortcuts).where(and(eq(s.browserShortcuts.id, input.id), eq(s.browserShortcuts.userId, userId)));
    } else {
      if (!folder || input.expectedVersion !== folder.version) throw conflict();
      // Removing a folder preserves its links and moves them to the main grid.
      await tx.update(s.browserShortcuts).set({ folderId: null, version: sql`${s.browserShortcuts.version} + 1` }).where(and(eq(s.browserShortcuts.userId, userId), eq(s.browserShortcuts.folderId, folder.id)));
      await tx.delete(s.browserShortcutFolders).where(and(eq(s.browserShortcutFolders.id, input.id), eq(s.browserShortcutFolders.userId, userId)));
    }
    return readBrowserShortcuts(tx, userId);
  });
}
