import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { readConfig } from "@/lib/env";
import { FinanceNav } from "@/features/finance/components/views";
import { originalSheetView } from "@/features/sheets/service";
import { OriginalSourceTable, RefreshSourceButton } from "@/features/sheets/source-view";
import { DomainError } from "@/lib/domain-error";
export const dynamic="force-dynamic";
export default async function SourceSheetPage() {
  const {db,userId,today,timezone}=await dailyContext(),{config}=readConfig();
  let view:Awaited<ReturnType<typeof originalSheetView>>|undefined,error="";
  try { if(!config)throw new DomainError("A conexão Google ainda não está disponível.");view=await originalSheetView(db,config,userId); }
  catch(reason){error=reason instanceof DomainError?reason.message:"Não foi possível ler a planilha agora. Tente atualizar novamente.";}
  return <><div className="page-heading"><div><p className="eyebrow">A planilha é a fonte</p><h1>Sua planilha financeira.</h1><p>Continue controlando seu dinheiro no Google Sheets e acompanhe os mesmos valores aqui.</p></div></div><FinanceNav /><div className="source-toolbar"><div>{view&&<><strong>{view.title}</strong><p className="field-help">{view.tabTitle} · Última leitura: {new Intl.DateTimeFormat("pt-BR",{timeZone:timezone,dateStyle:"short",timeStyle:"short"}).format(new Date(view.fetchedAt))}</p></>}</div><div className="source-actions"><Link className="button quiet" href="/finance/sheets">Trocar arquivo ou aba</Link><RefreshSourceButton /></div></div>
    <p className="field-help">Atualiza ao abrir esta página ou ao clicar em Atualizar da planilha. Nenhum lançamento, saldo ou valor da origem é alterado.</p>
    {view?<><a className="text-link source-open" href={`https://docs.google.com/spreadsheets/d/${view.fileId}/edit#gid=${view.sheetId}`} target="_blank" rel="noopener noreferrer">Editar no Google Sheets</a><OriginalSourceTable key={`${view.fileId}:${view.sheetId}`} view={view} today={today} /></>:<section className="panel"><h2>Não foi possível carregar a aba.</h2><p role="alert" className="form-error">{error}</p><Link className="button primary" href="/finance/sheets">Conferir conexão e seleção</Link></section>}
  </>;
}
