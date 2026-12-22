import { Panel } from "@/components/ui/panel";
import { FormMessage } from "@/components/ui/form-message";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { dailyContext } from "@/features/daily/context";
import { DriveShortcutForm, DriveRefreshButton } from "@/features/drive/components/forms";
import { DriveIcon } from "@/features/drive/components/shortcuts";
import { driveOptions, readDriveShortcut } from "@/features/drive/repository";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Atalho do Drive" };
export default async function DriveShortcutPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ notice?: string }> }) {
  const { db, userId, timezone } = await dailyContext(), { id } = await params, value = await readDriveShortcut(db, userId, id);
  if (!value) notFound();
  const options = await driveOptions(db, userId), { shortcut } = value;
  const format = (date: Date) => new Intl.DateTimeFormat("pt-BR", { timeZone: timezone, dateStyle: "short", timeStyle: "short" }).format(date);
  return <><PageHeader><div className="drive-title"><DriveIcon icon={shortcut.icon} color={shortcut.color} /><h1>{shortcut.label}</h1></div><ActionLink  href="/drive">Todos os arquivos</ActionLink></PageHeader>
    {(await searchParams).notice === "unavailable" && <FormMessage tone="error" role="alert">Não foi possível abrir. Confira a conexão e o acesso ao arquivo no Google Drive.</FormMessage>}
    <div className="settings-grid"><Panel><h2>Organizar atalho</h2><DriveShortcutForm value={value} options={options} /></Panel><Panel><h2>Arquivo original</h2><p className="drive-original-name">{shortcut.originalName}</p><p className="muted">{shortcut.mimeType === "application/vnd.google-apps.folder" ? "Pasta" : shortcut.mimeType}</p><p className="muted">Conferido em {format(shortcut.verifiedAt)}</p>{shortcut.modifiedTime && <p className="muted">Modificado em {format(shortcut.modifiedTime)}</p>}<div className="stack"><NativeActionLink indicator={false}  variant="primary" href={"/api/integrations/google/drive/open?id=" + id} target="_blank" rel="noopener noreferrer">Abrir no Google Drive ↗</NativeActionLink><DriveRefreshButton id={id} /></div><p className="record-management-link"><RemovalLink kind="drive-shortcut" id={id} /></p></Panel></div></>;
}
