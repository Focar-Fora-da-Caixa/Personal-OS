import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { ensureUserDefaults } from "@/features/settings/bootstrap";
import { PreferencesForm } from "@/features/settings/components/preferences-form";
import { SignOutButton } from "@/features/auth/components/auth-buttons";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const { user } = await requireOwnerSession();
  const db = getDatabase();
  await ensureUserDefaults(db, user.id);
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  return <><div className="page-heading"><div><p className="eyebrow">Do seu jeito</p><h1>Configurações</h1><p>Ajuste a experiência à sua rotina.</p></div></div>
    <div className="settings-grid"><section className="panel"><div className="panel-heading"><h2>Preferências</h2></div><PreferencesForm values={settings} /></section>
      <div className="settings-side"><section className="panel"><div className="panel-heading"><h2>Conexões Google</h2></div><p className="panel-copy">O login dá acesso ao seu espaço. Agenda, arquivos e planilhas terão autorizações próprias nas próximas entregas.</p><ul className="connections-list">{["Google Calendar", "Google Drive", "Google Sheets"].map((name) => <li key={name}><span>{name}</span><span className="muted">Não conectado</span></li>)}</ul></section><section className="panel"><div className="panel-heading"><h2>Sua sessão</h2></div><SignOutButton /></section></div></div>
  </>;
}
