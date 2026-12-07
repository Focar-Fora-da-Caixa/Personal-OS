import { z } from "zod";

export const homeWidgetIds = ["progression", "values", "goals", "agenda", "files", "capture", "tasks", "habits", "areas", "review", "finance", "weekly"] as const;
export type HomeWidgetId = typeof homeWidgetIds[number];
export const homeWidgetLabels: Record<HomeWidgetId, string> = {
  progression: "Evolução pessoal", values: "Seus valores", goals: "Percurso das metas", agenda: "Agenda de hoje", files: "Seus arquivos",
  capture: "Captura rápida", tasks: "Seu dia", habits: "Hábitos de hoje", areas: "Áreas da vida", review: "Revisão semanal", finance: "Resumo financeiro", weekly: "Foco da semana",
};
export const homeLayoutSchema = z.object({
  schemaVersion: z.literal(1),
  columns: z.union([z.literal(1), z.literal(2)]),
  widgets: z.array(z.object({ id: z.enum(homeWidgetIds), visible: z.boolean(), width: z.enum(["full", "half"]) })).max(homeWidgetIds.length).refine(widgets => new Set(widgets.map(widget => widget.id)).size === widgets.length),
});
export type HomeLayout = z.infer<typeof homeLayoutSchema>;
export const homeLayoutInput = z.object({ expectedVersion: z.coerce.number().int().positive(), layout: homeLayoutSchema });
export function defaultHomeLayout(): HomeLayout {
  return { schemaVersion: 1, columns: 2, widgets: homeWidgetIds.map(id => ({ id, visible: id !== "finance" && id !== "weekly", width: ["habits", "areas", "finance", "weekly"].includes(id) ? "half" : "full" })) };
}
export function normalizeHomeLayout(raw: unknown): HomeLayout {
  const parsed = homeLayoutSchema.safeParse(raw), defaults = defaultHomeLayout();
  if (!parsed.success) return defaults;
  const present = new Set(parsed.data.widgets.map(widget => widget.id));
  return { ...parsed.data, widgets: [...parsed.data.widgets, ...defaults.widgets.filter(widget => !present.has(widget.id))] };
}
export function moveHomeWidget(layout: HomeLayout, id: HomeWidgetId, direction: -1 | 1): HomeLayout {
  const index = layout.widgets.findIndex(widget => widget.id === id), next = index + direction;
  if (index < 0 || next < 0 || next >= layout.widgets.length) return layout;
  const widgets = layout.widgets.map(widget => ({ ...widget }));
  [widgets[index], widgets[next]] = [widgets[next], widgets[index]];
  return { ...layout, widgets };
}
