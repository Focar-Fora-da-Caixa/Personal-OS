import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { dailyContext } from "@/features/daily/context";
import { readGuideSettings } from "@/features/guide/repository";
import { GuideSettingsForm } from "@/features/guide/components/forms";
export default async function GuideSettingsPage() {
  const { db, userId, weekStartsOn, timezone } = await dailyContext(), { settings, saved } = await readGuideSettings(db, userId, weekStartsOn);
  return <><PageHeader><div><p className="eyebrow">Configurações · {timezone}</p><h1>Meus momentos de planejamento</h1></div><ActionLink  href="/guide">Voltar ao guia</ActionLink></PageHeader><Panel className="guide-settings"><GuideSettingsForm settings={settings} version={saved?.version ?? 0} /><ActionLink href="/settings/reminders">Lembretes e notificações</ActionLink></Panel></>;
}
