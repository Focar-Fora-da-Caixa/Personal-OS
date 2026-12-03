import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ArrowUpRight, CalendarDays, Compass, Sprout } from "lucide-react";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { personalValues, preferences } from "@/lib/db/schema";
import { ensureUserDefaults } from "@/features/settings/bootstrap";
import { listUserAreas } from "@/features/settings/repository";

export default async function HomePage() {
  const { user } = await requireOwnerSession();
  const db = getDatabase();
  await ensureUserDefaults(db, user.id);
  const [values, lifeAreas, [settings]] = await Promise.all([
    db.select().from(personalValues).where(eq(personalValues.userId, user.id)).orderBy(asc(personalValues.sortOrder)),
    listUserAreas(db, user.id),
    db.select().from(preferences).where(eq(preferences.userId, user.id)),
  ]);
  const date = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: settings.timezone }).format(new Date());
  return <>
    <div className="page-heading"><div><p className="eyebrow">{date}</p><h1>Um dia de cada vez.</h1><p>Seu espaço para manter o que importa em vista.</p></div><span className="outline-label">Início</span></div>
    <section className="values-strip" aria-label="Seus cinco valores fundamentais">{values.map((value, position) => <article key={value.id}><span className="value-number">0{position + 1}</span><h2>{value.name}</h2><p>{value.definition}</p></article>)}</section>
    <div className="dashboard-grid"><section className="panel daily-panel"><div className="panel-heading"><h2>Seu dia</h2><CalendarDays size={18} aria-hidden="true" /></div><div className="empty-state"><span className="empty-icon"><Sprout size={28} aria-hidden="true" /></span><h3>Espaço para o próximo passo.</h3><p>O planejamento diário, as tarefas e os hábitos serão conectados na próxima entrega.</p><span className="outline-label">Em preparação</span></div></section>
    <section className="panel"><div className="panel-heading"><h2>Áreas da vida</h2><Compass size={18} aria-hidden="true" /></div><ul className="areas-list">{lifeAreas.map((area) => <li key={area.id}>{area.name}</li>)}</ul><Link className="text-link" href="/areas">Ver minhas áreas<ArrowUpRight size={16} aria-hidden="true" /></Link></section></div>
  </>;
}
