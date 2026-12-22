import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import Link from "next/link";
import { z } from "zod";
import { dailyContext } from "@/features/daily/context";
import { removalKinds, removalInfo } from "@/features/removal/domain";
import { listRemovableRecords } from "@/features/removal/repository";
import { RemoveRecordForm } from "@/features/removal/form";
import { RecordsFilter } from "@/features/removal/filter";

export const metadata = { title: "Gerenciar registros" };
export default async function RecordsPage({ searchParams }: { searchParams: Promise<{ kind?: string; page?: string; id?: string }> }) {
  const { db, userId } = await dailyContext(), query = await searchParams;
  const kind = z.enum(removalKinds).safeParse(query.kind).data;
  const page = z.coerce.number().int().min(1).max(10000).safeParse(query.page).data ?? 1;
  // The overview is bounded per type; full lists keep server-side pagination.
  const groups = await Promise.all((kind ? [kind] : removalKinds).map(async key => ({
    kind: key,
    ...await listRemovableRecords(db, userId, key, kind ? page : 1, kind ? z.uuid().safeParse(query.id).data : undefined, kind ? 50 : 10),
  })));
  const visible = groups.filter(group => kind || group.items.length);
  return <><PageHeader><div><h1>Gerenciar registros</h1></div><ActionLink  href="/settings">Configurações</ActionLink></PageHeader>
    <RecordsFilter selected={kind ?? "all"} />
    <div className="stack">{visible.map(group => <section className="panel" key={group.kind}><h2>{removalInfo[group.kind].label}</h2>{kind && <ContextHelp label="Como funciona">{removalInfo[group.kind].impact}</ContextHelp>}
      {group.items.length ? <ul className="removal-list">{group.items.map(item => <li key={`${item.id}:${item.token}`}><div><strong>{item.title}</strong>{item.detail && <p className="field-help">{item.detail}</p>}</div><RemoveRecordForm kind={group.kind} {...item} /></li>)}</ul> : <p className="panel-copy">Nenhum registro nesta página.</p>}
      {kind ? <nav className="form-actions" aria-label="Páginas de registros">{page > 1 && <Link className="text-link" href={`/settings/records?kind=${kind}&page=${page - 1}`}>Anterior</Link>}{group.hasMore && <Link className="text-link" href={`/settings/records?kind=${kind}&page=${page + 1}`}>Próxima</Link>}</nav> : group.hasMore && <Link className="text-link" href={`/settings/records?kind=${group.kind}`}>Ver todos: {removalInfo[group.kind].label.toLowerCase()}</Link>}
    </section>)}</div>{!visible.length && <section className="panel"><p className="panel-copy">Você ainda não tem registros para remover.</p></section>}
    <ContextHelp label="Como funciona">Conexões Google e iCloud podem ser desconectadas nas respectivas telas. Eventos e arquivos externos continuam sob seu controle no serviço de origem.</ContextHelp></>;
}
