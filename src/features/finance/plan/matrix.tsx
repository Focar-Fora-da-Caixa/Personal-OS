"use client";
import Link from "next/link";
import { useState } from "react";
import type { financePlanLines, financePlanValues } from "@/lib/db/schema";
import { moneyText } from "../domain";
import { totals } from "./domain";
type Line = typeof financePlanLines.$inferSelect;
type Value = typeof financePlanValues.$inferSelect;
export const monthLabel = (month: string) => new Intl.DateTimeFormat("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
export function PlanMatrix({ lines, values, months }: { lines: Line[]; values: Value[]; months: string[] }) {
  const [closed, setClosed] = useState<string[]>([]);
  const groups = [...new Set(lines.map(l => `${l.kind}:${l.groupName}`))];
  const valueFor = (line: Line, month: string) => values.find(v => v.lineId === line.id && v.month === `${month}-01`);
  const totalFor = (items: Line[], month: string) => totals(items.map(l => ({ kind: l.kind, amountMinor: valueFor(l, month)?.amountMinor ?? null })));
  return <div className="plan-scroll" role="region" aria-label="Grade mensal do planejamento financeiro" tabIndex={0}><table className="plan-matrix"><caption>Planejamento por mês. Totais consideram apenas valores preenchidos; grupos não são somados duas vezes.</caption><thead><tr><th scope="col">Item / grupo</th>{months.map(month => <th scope="col" key={month}>{monthLabel(month)}</th>)}</tr></thead>{groups.map(key => {
    const items = lines.filter(l => `${l.kind}:${l.groupName}` === key), first = items[0], collapsed = closed.includes(key);
    return <tbody key={key}><tr className="plan-group"><th scope="row"><button aria-label={`${collapsed ? "Expandir" : "Recolher"} ${first.groupName || (first.kind === "income" ? "Receitas" : "Despesas")}`} aria-expanded={!collapsed} onClick={() => setClosed(v => collapsed ? v.filter(k => k !== key) : [...v, key])}>{first.groupName || (first.kind === "income" ? "Receitas" : "Despesas")}</button><span>{first.kind === "income" ? "Receitas" : "Despesas"} · {items.length} item(ns)</span></th>{months.map(month => <td key={month}>{moneyText(totalFor(items, month)[first.kind])}</td>)}</tr>{!collapsed && items.map(line => <tr key={line.id}><th scope="row">{line.name}</th>{months.map(month => { const v = valueFor(line, month); return <td key={month}><Link className={v?.paid ? "plan-cell is-paid" : "plan-cell"} href={`/finance/plan/${line.id}?month=${month}`} aria-label={`Editar ${line.name}, ${monthLabel(month)}`}><strong>{v?.amountMinor == null ? "Preencher" : moneyText(v.amountMinor)}</strong>{v?.dueOn && <span>Vence dia {v.dueOn.slice(-2)}</span>}{v?.paid && <span>Pago informado</span>}</Link></td>; })}</tr>)}</tbody>;
  })}<tfoot>{([['income', 'Entradas previstas'], ['expense', 'Saídas previstas'], ['remaining', 'Restante previsto']] as const).map(([key, label]) => <tr key={key}><th scope="row">{label}</th>{months.map(month => { const value = totalFor(lines, month)[key]; return <td key={month} className={BigInt(value) < 0n ? "plan-negative" : ""}>{moneyText(value)}</td>; })}</tr>)}</tfoot></table></div>;
}
