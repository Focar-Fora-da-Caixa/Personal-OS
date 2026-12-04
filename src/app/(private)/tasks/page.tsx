import { TasksPage } from "@/features/daily/components/task-page";
export default async function Page({ searchParams }: { searchParams: Promise<{ filter?: string; view?: string }> }) {
  const { filter, view } = await searchParams;
  return <TasksPage inbox={false} filter={filter} view={view} />;
}
