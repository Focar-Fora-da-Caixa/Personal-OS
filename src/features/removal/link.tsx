import Link from "next/link";
import type { RemovalKind } from "./domain";

export function RemovalLink({ kind, id }: { kind?: RemovalKind; id?: string }) {
  const query = new URLSearchParams();
  if (kind) query.set("kind", kind);
  if (id) query.set("id", id);
  return <Link className="text-link" href={`/settings/records?${query}`}>{id ? "Remover este registro" : "Gerenciar e remover registros"}</Link>;
}
