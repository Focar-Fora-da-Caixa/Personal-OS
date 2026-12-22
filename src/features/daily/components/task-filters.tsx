"use client";
import { ActionButton } from "@/components/ui/action-button";

import { Form, Field, Input, Select } from "@/components/ui/form-controls";

import { ActionGroup } from "@/components/ui/action-group";

import { ActionLink } from "@/components/ui/action-link";

import { useState } from "react";
import { Search } from "lucide-react";
import { ContextHelp } from "@/components/ui/context-help";
import { hasTaskFilters, taskFilterQuery, taskPeriods, taskStatuses, type TaskFilters } from "../task-filters";
type Option = { id: string; name: string; archived: boolean };
export function TaskFilterForm({ filters, areas, projects }: { filters: TaskFilters; areas: Option[]; projects: Option[] }) {
  const [period, setPeriod] = useState(filters.period);
  return <Form action="/tasks" className="task-filter-form" aria-label="Buscar e filtrar tarefas">
    <input type="hidden" name="view" value={filters.view} /><input type="hidden" name="filter" value={filters.filter} />
    <div className="task-filter-search"><Field><span className="sr-only">Buscar tarefas</span><Input name="q" type="search" defaultValue={filters.q} maxLength={160} placeholder="Buscar tarefas…" /></Field><ActionButton type="submit"><Search size={16} aria-hidden="true" />Buscar</ActionButton></div>
    <details className="task-filter-options" open={!!(filters.area || filters.project || filters.status !== "any" || filters.period !== "all")}><summary>Filtros</summary><div className="task-filter-fields">
      <Field>Área<Select name="area" defaultValue={filters.area}><option value="">Todas as áreas</option><option value="none">Sem área</option>{areas.map(area => <option key={area.id} value={area.id}>{area.name}{area.archived ? " (arquivada)" : ""}</option>)}</Select></Field>
      <Field>Projeto<Select name="project" defaultValue={filters.project}><option value="">Todos os projetos</option><option value="none">Sem projeto</option>{projects.map(project => <option key={project.id} value={project.id}>{project.name}{project.archived ? " (arquivado)" : ""}</option>)}</Select></Field>
      <Field>Status<Select name="status" defaultValue={filters.status}>{Object.entries(taskStatuses).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
      <Field>Planejada para<Select name="period" value={period} onChange={event => setPeriod(event.target.value as TaskFilters["period"])}>{Object.entries(taskPeriods).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</Select></Field>
      {period === "range" && <><Field>De<Input name="from" type="date" defaultValue={filters.from} min="1900-01-01" max="2199-12-31" /></Field><Field>Até<Input name="to" type="date" defaultValue={filters.to} min="1900-01-01" max="2199-12-31" /></Field></>}
    </div><ActionGroup><ActionButton variant="primary" type="submit">Aplicar filtros</ActionButton><ContextHelp label="Filtros de tarefas">Busca no título e nas observações. Área inclui o vínculo direto ou um projeto não arquivado daquela área, sem duplicar a tarefa. Sem área significa sem nenhum desses vínculos. Status específico substitui os grupos Em aberto, Concluídas e Todas; escolher um grupo remove o status específico. Próximos 7 dias inclui hoje e mais seis dias. Atrasadas considera somente tarefas em aberto. Os filtros usam a data planejada, no fuso da conta.</ContextHelp></ActionGroup></details>
    {hasTaskFilters(filters) && <ActionLink  href={`/tasks?${taskFilterQuery({ ...filters, q:"", area:"", project:"", period:"all", status:"any", from:"", to:"" })}`}>Limpar filtros</ActionLink>}
  </Form>;
}
