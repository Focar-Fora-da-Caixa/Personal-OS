import { EntityList } from "@/features/planning/components/entity-list";
import type { ProjectQuery } from "@/features/planning/project-views";
export default async function Page({searchParams}:{searchParams:Promise<ProjectQuery>}) { return <EntityList kind="projects" query={await searchParams}/>; }
