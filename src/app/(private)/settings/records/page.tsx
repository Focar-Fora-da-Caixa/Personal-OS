import Link from "next/link";
import { z } from "zod";
import { dailyContext } from "@/features/daily/context";
import { removalKinds, removalInfo } from "@/features/removal/domain";
import { listRemovableRecords } from "@/features/removal/repository";
import { RemoveRecordForm } from "@/features/removal/form";

export const metadata = { title: "Gerenciar registros" };
export default async function RecordsPage({ searchParams }: { searchParams: Promise<{ kind?: string; page?: string; id?: string }> }) {
  const { db, userId } = await dailyContext(), query = await searchParams;
  const kind = z.enum(removalKinds).safeParse(query.kind).data ?? "task";
  const page = z.coerce.number().int().min(1).max(10000).safeParse(query.page).data ?? 1;
  const { items, hasMore } = await listRemovableRecords(db, userId, kind, page, z.uuid().safeParse(query.id).data);
  return <><div className="page-heading"><div><p className="eyebrow">Seu espaço, suas escolhas</p><h1>Gerenciar registros</h1><p>Remova o que você não quer manter, incluindo itens arquivados.</p></div><Link className="text-link" href="/settings">Configurações</Link></div>
    <form className="records-filter" action="/settings/records"><label>Tipo de registro<select name="kind" defaultValue={kind}>{removalKinds.map(key => <option key={key} value={key}>{removalInfo[key].label}</option>)}</select></label><button className="button quiet">Mostrar registros</button></form>
    <section className="panel"><h2>{removalInfo[kind].label}</h2><p className="panel-copy">{removalInfo[kind].impact}</p>
      {items.length ? <ul className="removal-list">{items.map(item => <li key={`${item.id}:${item.token}`}><div><strong>{item.title}</strong>{item.detail && <p className="field-help">{item.detail}</p>}</div><RemoveRecordForm kind={kind} {...item} /></li>)}</ul> : <p className="panel-copy">Nenhum registro nesta página.</p>}
      <nav className="form-actions" aria-label="Páginas de registros">{page > 1 && <Link className="text-link" href={`/settings/records?kind=${kind}&page=${page - 1}`}>Anterior</Link>}{hasMore && <Link className="text-link" href={`/settings/records?kind=${kind}&page=${page + 1}`}>Próxima</Link>}</nav>
    </section><p className="field-help">Conexões Google e iCloud podem ser desconectadas nas respectivas telas. Eventos e arquivos externos continuam sob seu controle no serviço de origem.</p></>;
}
