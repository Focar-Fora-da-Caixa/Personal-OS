import { z } from "zod";

export const searchKinds = ["identity", "task", "project", "goal", "habit", "area", "skill", "journal", "review", "file", "material"] as const;
export type SearchKind = typeof searchKinds[number];
export const searchLabels: Record<SearchKind, string> = {
  identity: "Identidade", task: "Tarefas", project: "Projetos", goal: "Metas", habit: "Hábitos", area: "Áreas",
  skill: "Habilidades", journal: "Diário e notas", review: "Revisões", file: "Arquivos do Drive", material: "Materiais de estudo",
};
export const searchInput = z.object({
  q: z.string().trim().min(2).max(160),
  kind: z.enum(["all", ...searchKinds]).default("all"),
  state: z.enum(["active", "archived", "all"]).default("active"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
}).refine(value => value.kind !== "all" || value.page === 1);
export type SearchFilters = z.infer<typeof searchInput>;
export type SearchItem = { id: string; title: string; href: string; date: string | null; archived: boolean };
export type SearchGroup = { kind: SearchKind; items: SearchItem[]; hasMore: boolean };
export type SearchState = {
  status: "idle" | "error" | "success";
  message: string;
  filters?: SearchFilters;
  groups: SearchGroup[];
};
export const initialSearchState: SearchState = { status: "idle", message: "", groups: [] };
export function searchItemHref(kind: SearchKind, id: string, archived: boolean, parentId?: string) {
  if (kind === "area") return "/areas" + (archived ? "?filter=archived" : "") + "#area-" + id;
  if (kind === "material") return "/skills/" + parentId + "#material-" + id;
  const paths: Record<Exclude<SearchKind, "area" | "material">, string> = { identity: "/identity/", task: "/tasks/", project: "/projects/", goal: "/goals/", habit: "/habits/", skill: "/skills/", journal: "/journal/", review: "/reviews/", file: "/drive/" };
  return paths[kind] + id;
}
