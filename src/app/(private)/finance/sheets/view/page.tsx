import { FormMessage } from "@/components/ui/form-message";
import { Panel } from "@/components/ui/panel";
import { ActionLink, NativeActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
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
  return <><PageHeader><div><h1>Sua planilha financeira.</h1></div></PageHeader><FinanceNav /><div className="source-toolbar"><div>{view&&<><strong>{view.title}</strong><p className="field-help">{view.tabTitle} · Última leitura: {new Intl.DateTimeFormat("pt-BR",{timeZone:timezone,dateStyle:"short",timeStyle:"short"}).format(new Date(view.fetchedAt))}</p></>}</div><div className="source-actions"><ActionLink indicator={false}  href="/finance/sheets">Trocar arquivo ou aba</ActionLink><RefreshSourceButton /></div></div>
    <ContextHelp label="Como funciona">Atualiza ao abrir esta página ou ao clicar em Atualizar da planilha. Nenhum lançamento, saldo ou valor da origem é alterado.</ContextHelp>
    {view?<><NativeActionLink className="source-open" href={`https://docs.google.com/spreadsheets/d/${view.fileId}/edit#gid=${view.sheetId}`} target="_blank" rel="noopener noreferrer">Editar no Google Sheets</NativeActionLink><OriginalSourceTable key={`${view.fileId}:${view.sheetId}`} view={view} today={today} /></>:<Panel><h2>Não foi possível carregar a aba.</h2><FormMessage tone="error" role="alert">{error}</FormMessage><ActionLink indicator={false}  variant="primary" href="/finance/sheets">Conferir conexão e seleção</ActionLink></Panel>}
  </>;
}
