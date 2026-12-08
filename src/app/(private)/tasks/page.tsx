import { TasksPage } from "@/features/daily/components/task-page";
import type { TaskQuery } from "@/features/daily/task-filters";
export default async function Page({ searchParams }: { searchParams: Promise<TaskQuery> }) {
  return <TasksPage inbox={false} query={await searchParams} />;
}
