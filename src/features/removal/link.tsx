import { ActionLink } from "@/components/ui/action-link";
import { Settings2, Trash2 } from "lucide-react";
import type { RemovalKind } from "./domain";

export function RemovalLink({ kind, id }: { kind?: RemovalKind; id?: string }) {
  const query = new URLSearchParams();
  if (kind) query.set("kind", kind);
  if (id) query.set("id", id);
  const Icon = id ? Trash2 : Settings2;
  return <ActionLink indicator={false} className="record-management-action" href={`/settings/records?${query}`}><Icon size={16} aria-hidden="true" />{id ? "Remover este registro" : "Gerenciar e remover registros"}</ActionLink>;
}
