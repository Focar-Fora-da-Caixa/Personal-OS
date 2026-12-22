"use client";
import { FormMessage } from "@/components/ui/form-message";

import { Field, Select, Checkbox } from "@/components/ui/form-controls";

import { Panel } from "@/components/ui/panel";

import { ActionButton } from "@/components/ui/action-button";

import { ContextHelp } from "@/components/ui/context-help";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronRight, RefreshCw } from "lucide-react";
import { initiallyVisibleColumn, rowIsHidden, sourceSummary, type SourceCell, type SourceView } from "./source-domain";
export function RefreshSourceButton() {
  const router=useRouter(), [pending,startTransition]=useTransition();
  return <ActionButton variant="primary" type="submit" disabled={pending} onClick={()=>startTransition(()=>router.refresh())}><RefreshCw size={15} aria-hidden="true" />{pending?"Atualizando…":"Atualizar da planilha"}</ActionButton>;
}
function style(cell:SourceCell | undefined) {
  const background=cell?.background??"#ffffff";
  const dark=[1,3,5].map(i=>parseInt(background.slice(i,i+2),16)).reduce((a,b)=>a+b,0)<330;
  return { backgroundColor:background, color:cell?.foreground??(dark?"#ffffff":"#202124"), fontWeight:cell?.bold?600:undefined };
}
function heading(cell:SourceCell | undefined,index:number) { return cell?.date ? new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(`${cell.date}T12:00:00Z`)) : cell?.text || `Coluna ${index+1}`; }
export function OriginalSourceTable({view,today}:{view:SourceView;today:string}) {
  const [first,setFirst]=useState(initiallyVisibleColumn(view,today.slice(0,7))),[all,setAll]=useState(false),[showHidden,setShowHidden]=useState(false),[overrides,setOverrides]=useState<Record<string,boolean>>({});
  const header=view.rows[0], start=Math.min(Math.max(first,1),Math.max(view.columnCount-1,1)), columns=Array.from({length:Math.max(view.columnCount-1,0)},(_,i)=>i+1).filter(i=>all||(i>=start&&i<start+6));
  const folded=view.groups.filter(g=>overrides[g.id]??g.collapsed).map(g=>g.id), summary=sourceSummary(view,start);
  if(!view.rows.length)return <Panel><div className="heading-with-help"><h2>A aba está vazia.</h2><ContextHelp label="A aba está vazia">Preencha sua planilha no Google e atualize esta visualização.</ContextHelp></div></Panel>;
  return <>
    <div className="source-controls"><Field>Primeiro mês ou coluna<Select value={start} onChange={e=>setFirst(Number(e.target.value))} disabled={view.columnCount<2}>{header?.cells.slice(1).map((c,i)=><option key={i+1} value={i+1}>{heading(c,i+1)}</option>)}</Select></Field><Field layout="choice" className="check-choice"><Checkbox checked={all} onChange={e=>setAll(e.target.checked)} />Ver todas as colunas</Field><Field layout="choice" className="check-choice"><Checkbox checked={showHidden} onChange={e=>setShowHidden(e.target.checked)} />Mostrar linhas ocultas</Field></div>
    {summary&&<><p className="field-help">Resumo da planilha · {heading(header?.cells[start],start)}</p><dl className="finance-metrics source-summary">{summary.map(s=><div key={s.label}><dt>{({entradas:"Entradas",saidas:"Saídas",restante:"Restante"} as Record<string,string>)[s.label]}</dt><dd>{s.cell?.text||"Não informado"}</dd></div>)}</dl><ContextHelp label="Como funciona">O resumo usa os totais da sua planilha.</ContextHelp></>}
    {view.hasErrors&&<FormMessage tone="error" role="alert">A planilha contém erros de cálculo. Eles aparecem na visualização; confira a origem antes de usar os totais.</FormMessage>}
    <div className="source-scroll" role="region" aria-label="Visualização da planilha original" tabIndex={0}><table className="source-table"><caption className="sr-only">Planilha original</caption><thead><tr><th scope="col">{header?.cells[0]?.text||"Item"}</th>{columns.map(i=><th key={i} scope="col">{heading(header?.cells[i],i)}</th>)}</tr></thead><tbody>{view.rows.slice(1).filter(row=>!rowIsHidden(row,view.groups,folded,showHidden)).map(row=>{
      if(row.cells.every(c=>!c.text))return <tr key={row.index} className="source-spacer" aria-hidden="true"><td colSpan={columns.length+1} /></tr>;
      const group=view.groups.filter(g=>g.start===row.index), collapsed=group.some(g=>folded.includes(g.id));
      return <tr key={row.index} data-source-row={row.index}><th scope="row" style={style(row.cells[0])}>{group.length?<button className="source-group-button" aria-expanded={!collapsed} onClick={()=>setOverrides(old=>({...old,...Object.fromEntries(group.map(g=>[g.id,!collapsed]))}))}>{collapsed?<ChevronRight size={14} aria-hidden="true" />:<ChevronDown size={14} aria-hidden="true" />}{row.cells[0]?.text||`Linha ${row.index}`}</button>:row.cells[0]?.text||<span className="muted">Linha {row.index}</span>}</th>{columns.map(i=><td key={i} style={style(row.cells[i])} data-source-error={row.cells[i]?.error||undefined}><span title={row.cells[i]?.text}>{row.cells[i]?.text||""}</span></td>)}</tr>;
    })}</tbody></table></div>
    {view.clipped&&<p role="status" className="field-help">Há conteúdo além do limite desta visualização. Abra o arquivo no Google Sheets para consultar o restante.</p>}

  </>;
}
