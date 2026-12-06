import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { sheetsConnection as connection } from "@/features/sheets/connection";
import type { AppConfig } from "@/lib/env";
import { DomainError } from "@/lib/domain-error";
import { DriveApiError, driveMetadata } from "./api";
import { defaultDriveIcon, driveFileId, driveHref, driveResourceKey } from "./domain";
import { driveConflict, lockDriveOwner, type Database, type Tx } from "./repository";

async function readDrive(db: Database, config: AppConfig, userId: string, fileId: string, resourceKey: string | null, transport: typeof fetch) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const grant = await connection.token(db, config, userId);
    try {
      const data = await driveMetadata(grant.token, fileId, resourceKey, transport);
      await connection.assertConnection(db, userId, grant.generation, grant.version);
      return { data, generation: grant.generation, version: grant.version };
    } catch (error) {
      if (error instanceof DriveApiError && error.status === 401) {
        if (!attempt) { await connection.invalidateAccess(db, userId, grant.generation); continue; }
        await connection.rejectAccess(db, userId, grant.generation);
      }
      throw error instanceof DomainError ? error : new DomainError(error instanceof DriveApiError && [403, 404].includes(error.status) ? "Arquivo sem acesso ou indisponível. Confira no Google Drive ou selecione novamente." : "Não foi possível consultar o Google Drive. Tente novamente.");
    }
  } throw driveConflict();
}
async function fence(tx: Tx, userId: string, grant: { generation: number; version: number }) {
  await lockDriveOwner(tx, userId);
  const [row] = await tx.select().from(s.googleSheetsConnections).where(eq(s.googleSheetsConnections.userId, userId)).for("update");
  if (!row || row.state !== "active" || row.generation !== grant.generation || row.version !== grant.version) throw driveConflict();
}
export async function selectDriveFile(db: Database, config: AppConfig, userId: string, rawId: string, expectedVersion: number, rawKey: string | null, transport: typeof fetch = fetch) {
  const fileId = driveFileId.parse(rawId), resourceKey = driveResourceKey.parse(rawKey);
  const result = await readDrive(db, config, userId, fileId, resourceKey, transport);
  if (result.version !== expectedVersion) throw driveConflict();
  return db.transaction(async tx => {
    await fence(tx, userId, result);
    const [existing] = await tx.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.fileId, fileId))).for("update");
    const values = { originalName: result.data.name, mimeType: result.data.mimeType, resourceKey: result.data.resourceKey ?? resourceKey, modifiedTime: result.data.modifiedTime ? new Date(result.data.modifiedTime) : null, verifiedAt: new Date() };
    if (existing) {
      await tx.update(s.driveShortcuts).set(values).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, existing.id)));
      return existing.id;
    }
    const id = randomUUID();
    await tx.insert(s.driveShortcuts).values({ id, userId, fileId, label: values.originalName, icon: defaultDriveIcon(values.mimeType), ...values });
    return id;
  });
}
export async function refreshDriveFile(db: Database, config: AppConfig, userId: string, id: string, open: boolean, transport: typeof fetch = fetch) {
  const [shortcut] = await db.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, id)));
  if (!shortcut) throw driveConflict();
  const result = await readDrive(db, config, userId, shortcut.fileId, shortcut.resourceKey, transport);
  await db.transaction(async tx => {
    await fence(tx, userId, result);
    const [current] = await tx.select().from(s.driveShortcuts).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, id))).for("update");
    if (!current || current.fileId !== shortcut.fileId) throw driveConflict();
    await tx.update(s.driveShortcuts).set({ originalName: result.data.name, mimeType: result.data.mimeType, resourceKey: result.data.resourceKey ?? shortcut.resourceKey, modifiedTime: result.data.modifiedTime ? new Date(result.data.modifiedTime) : null, verifiedAt: new Date(), ...(open ? { lastOpenedAt: new Date() } : {}) }).where(and(eq(s.driveShortcuts.userId, userId), eq(s.driveShortcuts.id, id)));
  });
  return driveHref(shortcut.fileId, result.data.mimeType, result.data.resourceKey ?? shortcut.resourceKey);
}
