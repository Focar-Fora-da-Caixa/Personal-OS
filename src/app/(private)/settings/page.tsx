import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { ExportDownloads } from "@/features/data-export/components/download";
import { FavoritesForm, NicknameForm } from "@/features/experience/components/forms";
import { sheetsConnection } from "@/features/sheets/connection";
import { RemovalLink } from "@/features/removal/link";
import Link from "next/link";
import { icloudStatus } from "@/features/calendar/icloud/repository";
import { connectionStatus } from "@/features/calendar/repository";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { SignOutButton } from "@/features/auth/components/auth-buttons";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { user } = await requireUserSession();
  const db = getDatabase();
  const calendar = await connectionStatus(db, user.id);
  const icloud = await icloudStatus(db, user.id);
  const sheets = await sheetsConnection.connectionStatus(db, user.id);
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  return <><PageHeader><div><h1>Configurações</h1></div></PageHeader>
    <div className="settings-grid"><Panel><PanelHeader><h2>Preferências</h2></PanelHeader><p><ActionLink href="/settings/reminders">Lembretes e notificações</ActionLink></p><p><ActionLink  href="/settings/guide">Meus momentos de planejamento</ActionLink></p><PreferencesForm values={settings} /></Panel>
      <div className="settings-side"><Panel><PanelHeader><h2>Conexões</h2></PanelHeader><p><ActionLink href="/settings/sync">Sincronização</ActionLink></p><p><ActionLink href="/settings/extension">Extensão do Chrome</ActionLink></p><p><ActionLink href="/settings/assistants">Assistentes e API</ActionLink></p><ul className="connections-list"><li><Link href="/calendar?provider=icloud" prefetch={false}>iCloud</Link><span className="muted">{icloud.state === "active" ? "Conectado" : icloud.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li><li><Link href="/calendar?provider=google" prefetch={false}>Google Calendar</Link><span className="muted">{calendar.state === "active" ? "Conectado" : calendar.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li><li><Link href="/drive">Google Drive</Link><span className="muted">{sheets.state === "active" ? "Conectado" : sheets.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li><li><Link href="/finance/sheets" prefetch={false}>Google Sheets</Link><span className="muted">{sheets.state === "active" ? "Conectado" : sheets.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li></ul></Panel><Panel><PanelHeader><h2>Sua sessão</h2></PanelHeader><SignOutButton /></Panel></div></div>
  <div className="settings-experience"><Panel><h2>Seu apelido</h2><NicknameForm nickname={settings.nickname} version={settings.version} /></Panel><Panel><h2>Sua Home</h2><ActionLink  href="/settings/home">Escolher e organizar blocos</ActionLink></Panel><Panel id="mobile-shortcuts"><h2>Atalhos do celular</h2><FavoritesForm favorites={settings.mobileFavorites} version={settings.version} /></Panel></div>
  <Panel className="account-data"><div className="heading-with-help"><h2>Seus dados</h2><ContextHelp label="Exportar seus dados">JSON guarda os dados completos da sua conta, incluindo Diário, finanças e vínculos. CSV baixa um ZIP com arquivos por tipo. Credenciais e tokens ficam fora. Guarde o download em local privado. A exportação não substitui o backup do banco e ainda não há importação automática deste arquivo.</ContextHelp></div><ExportDownloads /></Panel>
  <p className="record-management-link"><RemovalLink /></p></>;
}
