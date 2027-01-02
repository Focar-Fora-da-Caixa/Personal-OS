import { readConnections } from "@/features/sync/status";
import { ActionLink } from "@/components/ui/action-link";
import { readGuide } from "@/features/guide/repository";
import { GuideBar } from "@/features/guide/components/bar";
import { mobileFavorites } from "@/features/experience/domain";
import { UpdateNotice } from "@/features/experience/components/update-notice";
import { NicknamePrompt } from "@/features/experience/components/nickname-prompt";
import { eq } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUserSession();
  const [settings] = await getDatabase().select().from(preferences).where(eq(preferences.userId, user.id));
  const [guide, connections] = await Promise.all([
    readGuide(getDatabase(), user.id, settings.timezone, settings.weekStartsOn),
    readConnections(getDatabase(), user.id),
  ]);
  const reconnect = connections.filter(connection => connection.state === "needs_reauth");
  const unavailable = connections.filter(connection => connection.observation && connection.observation.status !== "ok");
  return <AppShell name={settings.nickname ?? user.name} theme={settings.theme} favorites={mobileFavorites(settings.mobileFavorites)}><UpdateNotice /><GuideBar initial={guide} />{(reconnect.length > 0 || unavailable.length > 0) && <aside className="connection-notice" role="status"><div>{reconnect.length > 0 && <p>Reconecte {reconnect.map(connection => connection.name).join(", ")} para atualizar seus dados.</p>}{unavailable.length > 0 && <p>Confira a atualização de {unavailable.map(connection => connection.name).join(", ")}.</p>}</div><ActionLink href="/settings/sync">Ver conexões</ActionLink></aside>}{children}<NicknamePrompt nickname={settings.nickname} version={settings.version} userId={user.id} /></AppShell>;
}
