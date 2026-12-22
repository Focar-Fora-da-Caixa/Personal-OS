import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as s from "@/lib/db/schema";
import { dailyContext } from "@/features/daily/context";
import { DriveGroupForm } from "@/features/drive/components/forms";
import { RemovalLink } from "@/features/removal/link";
export const metadata: Metadata = { title: "Grupo de arquivos" };
export default async function DriveGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { db, userId } = await dailyContext(), { id } = await params;
  const [group] = await db.select().from(s.driveGroups).where(and(eq(s.driveGroups.userId, userId), eq(s.driveGroups.id, id)));
  if (!group) notFound();
  return <><PageHeader><h1>{group.name}</h1><ActionLink  href="/drive">Voltar ao Drive</ActionLink></PageHeader><Panel className="skill-workspace"><DriveGroupForm value={group} /><ActionLink  href={"/drive?group=" + id}>Ver arquivos do grupo</ActionLink><p className="record-management-link"><RemovalLink kind="drive-group" id={id} /></p></Panel></>;
}
