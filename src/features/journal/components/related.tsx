import { ActionLink } from "@/components/ui/action-link";
import { PanelHeader } from "@/components/ui/headings";
import Link from "next/link";
import type { MySql2Database } from "drizzle-orm/mysql2";
import type * as schema from "@/lib/db/schema";
import { journalFilters, journalTitle } from "../domain";
import { listJournal } from "../repository";

export async function RelatedJournal({ db, userId, context }: { db: MySql2Database<typeof schema>; userId: string; context: { date: string } | { goal: string } | { project: string } | { review: string } | { area: string } }) {
  const query = new URLSearchParams("date" in context ? { from: context.date, to: context.date } : context);
  const filters = journalFilters.parse(Object.fromEntries(query)), rows = await listJournal(db, userId, filters);
  return <section className="panel journal-related" aria-label="Diário relacionado"><PanelHeader><h2>Diário</h2><ActionLink  href={`/journal/new?${new URLSearchParams(context)}`}>Escrever neste contexto</ActionLink></PanelHeader>{rows.length ? <ul>{rows.slice(0, 5).map(entry => <li key={entry.id}><Link className="text-link" href={`/journal/${entry.id}`}>{journalTitle(entry)}</Link><time dateTime={entry.date}>{entry.date.split("-").reverse().join("/")}</time></li>)}</ul> : <p className="muted">Nenhum registro vinculado.</p>}<ActionLink  href={`/journal?${query}`}>Consultar registros</ActionLink></section>;
}
