import { TasksPage } from "@/features/daily/components/task-page";
export default async function Page({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  return <TasksPage inbox={false} filter={(await searchParams).filter} />;
}
