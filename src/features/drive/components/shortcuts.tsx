import { Panel } from "@/components/ui/panel";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import { File, Folder, Sheet, Music, Briefcase, BookOpen, Star, ArrowUpRight } from "lucide-react";
import { and, asc, eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { homeDrive, type Database } from "../repository";

export function DriveIcon({ icon, color }: { icon: string; color: string }) {
  const icons = { file: File, folder: Folder, sheet: Sheet, music: Music, briefcase: Briefcase, book: BookOpen };
  const Icon = icons[icon as keyof typeof icons] ?? File;
  return <span className={"drive-icon drive-color-" + color}><Icon size={22} aria-hidden="true" /></span>;
}
export function DriveShortcutCard({ shortcut }: { shortcut: { id: string; label: string; originalName: string; icon: string; color: string; favorite: boolean } }) {
  return <Panel as="article" className="drive-card"><div className="drive-card-heading"><DriveIcon icon={shortcut.icon} color={shortcut.color} />{shortcut.favorite && <Star size={16} aria-label="Favorito" />}</div><h2><a href={"/api/integrations/google/drive/open?id=" + shortcut.id} target="_blank" rel="noopener noreferrer">{shortcut.label}<ArrowUpRight size={16} aria-hidden="true" /></a></h2>{shortcut.label !== shortcut.originalName && <p className="muted">{shortcut.originalName}</p>}<ActionLink  href={"/drive/" + shortcut.id}>Organizar atalho</ActionLink></Panel>;
}
export async function HomeDrive({ db, userId }: { db: Database; userId: string }) {
  const shortcuts = await homeDrive(db, userId);
  return <HomeDriveLinks shortcuts={shortcuts} />;
}
export function HomeDriveLinks({ shortcuts }: { shortcuts: Awaited<ReturnType<typeof homeDrive>> }) {
  if (!shortcuts.length) return null;
  return <Panel className="home-drive" aria-label="Seus arquivos"><PanelHeader><h2>Seus arquivos</h2><ActionLink  href="/drive">Ver arquivos</ActionLink></PanelHeader><div className="home-drive-links">{shortcuts.map(row => <a key={row.id} href={"/api/integrations/google/drive/open?id=" + row.id} target="_blank" rel="noopener noreferrer"><DriveIcon icon={row.icon} color={row.color} /><span>{row.label}</span><ArrowUpRight size={15} aria-hidden="true" /></a>)}</div></Panel>;
}
export async function RelatedDrive({ db, userId, kind, id }: { db: Database; userId: string; kind: "project" | "skill"; id: string }) {
  const table = kind === "project" ? s.driveProjects : s.driveSkills, target = kind === "project" ? s.driveProjects.projectId : s.driveSkills.skillId;
  const rows = await db.select({ id: s.driveShortcuts.id, label: s.driveShortcuts.label }).from(table).innerJoin(s.driveShortcuts, and(eq(s.driveShortcuts.userId, table.userId), eq(s.driveShortcuts.id, table.shortcutId))).where(and(eq(table.userId, userId), eq(target, id))).orderBy(asc(s.driveShortcuts.sortOrder), asc(s.driveShortcuts.id));
  if (!rows.length) return null;
  return <Panel className="related-drive" aria-label="Arquivos vinculados"><PanelHeader><h2>Arquivos do Drive</h2><ActionLink  href="/drive">Organizar arquivos</ActionLink></PanelHeader><ul className="linked-list">{rows.map(row => <li key={row.id}><NativeActionLink indicator={false}  href={"/api/integrations/google/drive/open?id=" + row.id} target="_blank" rel="noopener noreferrer">{row.label}<ArrowUpRight size={15} aria-hidden="true" /></NativeActionLink></li>)}</ul></Panel>;
}
