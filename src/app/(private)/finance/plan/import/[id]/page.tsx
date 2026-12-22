import { FormMessage } from "@/components/ui/form-message";
import { Panel } from "@/components/ui/panel";
import { PageHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { notFound } from "next/navigation";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { readImportPreview } from "@/features/finance/plan/repository";
import { ConfirmImportForm } from "@/features/finance/plan/forms";
import { totals } from "@/features/finance/plan/domain";
import { moneyText } from "@/features/finance/domain";
export default async function PlanPreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await dailyContext(), run = await readImportPreview(db, userId, (await params).id); if (!run) notFound();
  const months = [...new Set(run.rows.map(r => r.month))].sort();
  return <><Link className="back-link" href="/finance/plan">Voltar sem importar</Link><PageHeader><div><h1>Confira a importação.</h1></div></PageHeader><Panel><h2>O que será aplicado</h2>{run.source && <ContextHelp label="O que será aplicado">Origem: Google Sheets. A aba será relida na confirmação; alterações detectadas na releitura bloqueiam esta importação. Nenhuma escrita será feita na planilha.</ContextHelp>}<p>{run.newLines} novos itens · {run.added} novos valores · {run.updated} alterações · {run.unchanged} sem mudança.</p>{run.conflicts.length > 0 && <FormMessage tone="error" role="alert">O planejamento mudou desde o envio. {run.conflicts.slice(0, 3).join(" ")} Volte e gere uma nova prévia.</FormMessage>}{run.warnings.length > 0 && <p role="status" className="field-help">{run.warnings.slice(0, 3).join(" ")}</p>}<ConfirmImportForm id={run.id} blocked={run.conflicts.length > 0} /><ContextHelp label="O que será aplicado">Itens ausentes no arquivo não serão apagados. Confira chaves e nomes para evitar cadastrar o mesmo compromisso com outra chave.</ContextHelp></Panel>
    <Panel className="plan-manage"><h2>Totais do arquivo por mês</h2><div className="plan-scroll"><table className="plan-preview"><thead><tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Restante</th></tr></thead><tbody>{months.map(month => { const total = totals(run.rows.filter(r => r.month === month)); return <tr key={month}><th>{month.slice(5)}/{month.slice(0, 4)}</th><td>{moneyText(total.income)}</td><td>{moneyText(total.expense)}</td><td>{moneyText(total.remaining)}</td></tr>; })}</tbody></table></div></Panel>
    <Panel className="plan-manage"><h2>Todos os registros do arquivo</h2><div className="plan-scroll"><table className="plan-preview"><thead><tr><th>Item / grupo</th><th>Mês</th><th>Tipo</th><th>Valor</th><th>Vencimento</th><th>Pago informado</th></tr></thead><tbody>{run.rows.map(row => <tr key={`${row.key}:${row.month}`}><th>{row.name}{row.groupName && <span className="muted"> · {row.groupName}</span>}</th><td>{row.month}</td><td>{row.kind === "income" ? "Receita" : "Despesa"}</td><td>{row.amountMinor === null ? "Sem valor" : moneyText(row.amountMinor)}</td><td>{row.dueOn?.split("-").reverse().join("/") ?? "Não informado"}</td><td>{row.paid ? "Sim" : "Não"}</td></tr>)}</tbody></table></div></Panel></>;
}
