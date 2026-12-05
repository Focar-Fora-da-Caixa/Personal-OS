"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { removalKinds, removalInfo, type RemovalKind } from "./domain";

export function RecordsFilter({ selected }: { selected: RemovalKind | "all" }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <div className="records-filter" aria-busy={pending}>
    <label>Tipo de registro<select value={selected} disabled={pending} onChange={event => {
      const value = event.target.value;
      startTransition(() => router.replace(value === "all" ? "/settings/records" : `/settings/records?kind=${value}`, { scroll: false }));
    }}><option value="all">Todos os registros</option>{removalKinds.map(kind => <option key={kind} value={kind}>{removalInfo[kind].label}</option>)}</select></label>
    {pending && <span className="field-help" role="status">Atualizando registros…</span>}
  </div>;
}
