import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { readGuideSettings } from "@/features/guide/repository";
import { GuideSettingsForm } from "@/features/guide/components/forms";
export default async function GuideSettingsPage() {
  const { db, userId, weekStartsOn, timezone } = await dailyContext(), { settings, saved } = await readGuideSettings(db, userId, weekStartsOn);
  return <><div className="page-heading"><div><p className="eyebrow">Configurações · {timezone}</p><h1>Meus momentos de planejamento</h1></div><Link className="text-link" href="/guide">Voltar ao guia</Link></div><section className="panel guide-settings"><GuideSettingsForm settings={settings} version={saved?.version ?? 0} /></section></>;
}
