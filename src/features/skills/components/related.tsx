import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { and, asc, eq } from "drizzle-orm";
import type { MySql2Database } from "drizzle-orm/mysql2";
import * as s from "@/lib/db/schema";

export async function RelatedSkills({ db, userId, kind, id }: { db: MySql2Database<typeof s>; userId: string; kind: "goal" | "project" | "habit"; id: string }) {
  const link = kind === "goal" ? s.skillGoals : kind === "project" ? s.skillProjects : s.skillHabits;
  const target = kind === "goal" ? s.skillGoals.goalId : kind === "project" ? s.skillProjects.projectId : s.skillHabits.habitId;
  const rows = await db.select({ id: s.skills.id, name: s.skills.name, archivedAt: s.skills.archivedAt }).from(link).innerJoin(s.skills, and(eq(s.skills.userId, link.userId), eq(s.skills.id, link.skillId))).where(and(eq(link.userId, userId), eq(target, id))).orderBy(asc(s.skills.name), asc(s.skills.id));
  if (!rows.length) return null;
  return <Panel className="related-skills" aria-label="Habilidades relacionadas"><h2>Habilidades relacionadas</h2><ul className="linked-list">{rows.map(row => <li key={row.id}><ActionLink  href={"/skills/" + row.id}>{row.name}{row.archivedAt ? " (arquivada)" : ""}</ActionLink></li>)}</ul></Panel>;
}
