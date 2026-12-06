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
  return <><div className="page-heading"><div><h1>Configurações</h1></div></div>
    <div className="settings-grid"><section className="panel"><div className="panel-heading"><h2>Preferências</h2></div><PreferencesForm values={settings} /></section>
      <div className="settings-side"><section className="panel"><div className="panel-heading"><h2>Conexões</h2></div><ul className="connections-list"><li><Link href="/calendar?provider=icloud" prefetch={false}>iCloud</Link><span className="muted">{icloud.state === "active" ? "Conectado" : icloud.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li><li><Link href="/calendar?provider=google" prefetch={false}>Google Calendar</Link><span className="muted">{calendar.state === "active" ? "Conectado" : calendar.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li><li><Link href="/finance/sheets" prefetch={false}>Google Sheets</Link><span className="muted">{sheets.state === "active" ? "Conectado" : sheets.state === "needs_reauth" ? "Reconectar" : "Não conectado"}</span></li></ul></section><section className="panel"><div className="panel-heading"><h2>Sua sessão</h2></div><SignOutButton /></section></div></div>
  <div className="settings-experience"><section className="panel"><h2>Seu apelido</h2><NicknameForm nickname={settings.nickname} version={settings.version} /></section><section id="mobile-shortcuts" className="panel"><h2>Atalhos do celular</h2><FavoritesForm favorites={settings.mobileFavorites} version={settings.version} /></section></div>
  <p className="record-management-link"><RemovalLink /></p></>;
}
