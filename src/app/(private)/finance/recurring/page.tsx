import { ActionLink } from "@/components/ui/action-link";
import { PageHeader, PanelHeader } from "@/components/ui/headings";
import { ContextHelp } from "@/components/ui/context-help";
import { RemovalLink } from "@/features/removal/link";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { financeContext } from "@/features/finance/context";
import { financeOptions } from "@/features/finance/repository";
import { listFinancialRules } from "@/features/finance/planning-repository";
import { moneyText } from "@/features/finance/domain";
import { FinancialRuleForm, PlanningToggleForm } from "@/features/finance/components/planning-forms";
import { FinanceNav } from "@/features/finance/components/views";
export default async function FinancialRulesPage() {
  const { db, userId, today } = await financeContext(), [options, rules] = await Promise.all([financeOptions(db, userId), listFinancialRules(db, userId)]);
  return <><PageHeader><div><h1>Séries financeiras.</h1></div></PageHeader><FinanceNav /><div className="finance-manage-grid"><section className="panel"><h2>Nova série financeira</h2>{options.accounts.some(a => !a.archivedAt) ? <FinancialRuleForm id={randomUUID()} today={today} {...options} /> : <><p className="panel-copy">Cadastre uma conta ativa para organizar os recebimentos ou pagamentos que se repetem.</p><Link className="button primary" href="/finance/accounts">Gerenciar contas</Link></>}</section><div className="stack">{!rules.length && <section className="panel"><div className="heading-with-help"><h2>Nenhuma série financeira</h2><ContextHelp label="Um modelo para cada compromisso">Use para aluguel, assinaturas e outras previsões. Ao pagar ou receber, abra o lançamento criado e registre a liquidação.</ContextHelp></div></section>}{rules.map(rule => {
    const account = options.accounts.find(a => a.id === rule.accountId), category = options.categories.find(c => c.id === rule.categoryId), blocked = Boolean(account?.archivedAt || category?.archivedAt);
    return <section key={rule.id} className="panel financial-rule-card"><PanelHeader><h2>{rule.description}</h2><strong>{moneyText(rule.amountMinor)}</strong></PanelHeader><p className="panel-copy">{rule.kind === "income" ? "Receita prevista" : "Despesa prevista"} · {account?.name} · {category?.name}</p><p className="field-help">{rule.active ? rule.endsOn && rule.endsOn < today ? "Série encerrada" : blocked ? "Geração suspensa: a conta ou categoria está arquivada." : "Série ativa" : "Série pausada"}. {rule.frequency === "monthly" ? `A cada ${rule.interval} mês(es), no dia ${rule.monthDay}` : rule.frequency === "daily" ? `A cada ${rule.interval} dia(s)` : `A cada ${rule.interval} semana(s), nos dias escolhidos`}.</p><ContextHelp label="Como funciona">O que já foi gerado permanece na lista. Pausar afeta somente a criação de novas previsões.</ContextHelp><details><summary>Editar série financeira</summary><FinancialRuleForm key={rule.version} id={rule.id} rule={rule} today={today} {...options} /></details><PlanningToggleForm item={rule} kind="rule" /><RemovalLink kind="finance-rule" id={rule.id} /><ActionLink  href="/finance">Ver lançamentos</ActionLink></section>;
  })}</div></div><p className="record-management-link"><RemovalLink kind="finance-rule" /></p></>;
}
