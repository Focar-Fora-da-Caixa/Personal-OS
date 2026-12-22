"use client";
import { EmptyState } from "@/components/ui/empty-state";

import { Panel } from "@/components/ui/panel";

import { FormMessage } from "@/components/ui/form-message";

import { Field, Input, Select } from "@/components/ui/form-controls";

import { ActionButton } from "@/components/ui/action-button";

import { PanelHeader } from "@/components/ui/headings";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, CheckSquare, Compass, File, FolderOpen, GraduationCap, Search, Sprout, Target, ClipboardCheck } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { useHydrated } from "@/hooks/use-hydrated";
import { searchAction } from "../actions";
import { initialSearchState, searchKinds, searchLabels, type SearchFilters, type SearchKind } from "../domain";

const icons = { identity: Compass, task: CheckSquare, project: FolderOpen, goal: Target, habit: Sprout, area: Compass, skill: GraduationCap, journal: BookOpen, review: ClipboardCheck, file: File, material: BookOpen };
export function SearchWorkspace() {
  const hydrated = useHydrated(), input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(""), [kind, setKind] = useState<SearchFilters["kind"]>("all"), [archive, setArchive] = useState<SearchFilters["state"]>("active");
  const [result, action, pending] = useActionState(searchAction, initialSearchState);
  useEffect(() => { if (hydrated) input.current?.focus(); }, [hydrated]);
  const matches = result.status === "success" && result.filters?.q === query.trim() && result.filters.kind === kind && result.filters.state === archive;
  const groups = matches ? result.groups.filter(group => group.items.length) : [];
  const visible = matches && !pending;
  function navigate(nextKind: SearchKind, page: number) {
    if (!result.filters) return;
    setKind(nextKind);
    const data = new FormData();
    for (const [key, value] of Object.entries({ ...result.filters, kind: nextKind, page })) data.set(key, String(value));
    startTransition(() => action(data));
  }
  function clear() { setQuery(""); setKind("all"); setArchive("active"); input.current?.focus(); }
  return <div className="search-workspace">
    <form action={action} role="search" aria-label="Busca global" className="panel global-search-form">
      <fieldset disabled={!hydrated || pending} className="search-fields">
        <Field className="global-search-query"><span className="sr-only">O que você procura?</span><Search size={20} aria-hidden="true" /><Input id="global-search-query" ref={input} name="q" type="search" autoComplete="off" minLength={2} maxLength={160} required value={query} onChange={event => setQuery(event.target.value)} placeholder="O que você procura?" /></Field>
        <div className="global-search-filters"><Field>Tipo<Select aria-label="Tipo de resultado" name="kind" value={kind} onChange={event => setKind(event.target.value as typeof kind)}><option value="all">Todos</option>{searchKinds.map(kind => <option value={kind} key={kind}>{searchLabels[kind]}</option>)}</Select></Field><Field>Registros<Select aria-label="Estado dos registros" name="state" value={archive} onChange={event => setArchive(event.target.value as typeof archive)}><option value="active">Ativos</option><option value="archived">Arquivados</option><option value="all">Todos</option></Select></Field><input type="hidden" name="page" value="1" /><ActionButton variant="primary" type="submit">{pending ? "Buscando…" : "Buscar"}</ActionButton>{query && <ActionButton type="button" onClick={clear}>Limpar</ActionButton>}<ContextHelp label="Pesquisa global">Busca nos registros da sua conta. Textos do diário e das revisões ajudam a localizar o registro, mas não aparecem nos resultados. Arquivos são encontrados pelo nome do atalho ou do material; o conteúdo do Google Drive e das planilhas não é consultado. O termo fica apenas na memória desta tela e na requisição autenticada, sem histórico de busca no app ou na URL.</ContextHelp></div>
      </fieldset>
    </form>
    <div aria-busy={pending} className="global-search-results">
      {pending && <p role="status" className="muted">Buscando…</p>}
      {result.status === "error" && query.trim().length > 0 && <FormMessage tone="error" role="alert">{result.message}</FormMessage>}
      <p role="status" className="sr-only">{visible ? groups.reduce((total, group) => total + group.items.length, 0) + " resultados nesta tela." : ""}</p>
      {visible && <section aria-label="Resultados da busca">{groups.length ? groups.map(group => {
        const Icon = icons[group.kind];
        return <Panel className="search-result-group" aria-label={searchLabels[group.kind] + " encontrados"} key={group.kind}>
          <PanelHeader><h2><Icon size={18} aria-hidden="true" />{searchLabels[group.kind]}<span>{group.items.length}{group.hasMore ? "+" : ""}</span></h2>{kind === "all" && group.hasMore && <ActionButton type="button" className="search-more" onClick={() => navigate(group.kind, 1)} aria-label={"Ver mais " + searchLabels[group.kind].toLocaleLowerCase("pt-BR")}>Ver mais</ActionButton>}</PanelHeader>
          <ul className="search-result-list">{group.items.map(item => <li key={item.id}><Link href={item.href} prefetch={false}><div><strong>{item.title}</strong><div className="search-result-meta">{item.archived && <span>Arquivado</span>}{item.date && <time dateTime={item.date}>{item.date.split("-").reverse().join("/")}</time>}</div></div><ArrowUpRight size={17} aria-hidden="true" /></Link></li>)}</ul>
          {kind !== "all" && <nav className="day-links search-pagination" aria-label="Páginas de resultados">{result.filters!.page > 1 && <ActionButton type="button" onClick={() => navigate(group.kind, result.filters!.page - 1)}>Anterior</ActionButton>}{(result.filters!.page > 1 || group.hasMore) && <span className="muted">Página {result.filters!.page}</span>}{group.hasMore && <ActionButton type="button" onClick={() => navigate(group.kind, result.filters!.page + 1)}>Próxima</ActionButton>}</nav>}
        </Panel>;
      }) : <EmptyState title={<>Nenhum registro encontrado.</>} icon={Search} className="search-empty">{kind !== "all" && result.filters!.page > 1 && <ActionButton type="button" onClick={() => navigate(kind as SearchKind, result.filters!.page - 1)}>Voltar à página anterior</ActionButton>}</EmptyState>}</section>}
    </div>
  </div>;
}
