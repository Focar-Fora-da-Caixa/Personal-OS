import Link from "next/link";
import { Columns3, List } from "lucide-react";

export function ViewSwitch({ path, view, filter, query: extraQuery }: { path: string; view: "list" | "board"; filter?: string; query?: string }) {
  return <nav className="view-switch" aria-label="Visualização das tarefas">{([
    { value: "list", label: "Lista", Icon: List },
    { value: "board", label: "Quadro", Icon: Columns3 },
  ] as const).map(({ value, label, Icon }) => {
    const query = new URLSearchParams(extraQuery ?? "");
    if (filter) query.set("filter", filter);
    query.set("view", value);
    return <Link key={value} href={`${path}?${query}`} aria-current={view === value ? "page" : undefined}><Icon size={16} aria-hidden="true" />{label}</Link>;
  })}</nav>;
}
