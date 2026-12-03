import type { Metadata } from "next";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { ensureUserDefaults } from "@/features/settings/bootstrap";
import { listUserAreas } from "@/features/settings/repository";

export const metadata: Metadata = { title: "Áreas da vida" };
export default async function AreasPage() {
  const { user } = await requireOwnerSession();
  const db = getDatabase();
  await ensureUserDefaults(db, user.id);
  const items = await listUserAreas(db, user.id);
  return <><div className="page-heading"><div><p className="eyebrow">O que você quer cultivar</p><h1>Áreas da vida</h1><p>Um lugar para cada parte importante da sua vida.</p></div></div><div className="area-grid">{items.map((area, index) => <article className="panel area-card" key={area.id}><span className="value-number">{String(index + 1).padStart(2, "0")}</span><h2>{area.name}</h2><p>{area.description || "Metas, projetos e hábitos desta área serão reunidos aqui nas próximas entregas."}</p></article>)}</div></>;
}
