export type AgentTask = {
  id: string; title: string; notes: string; status: "open" | "done" | "canceled";
  workflow_status: "inbox" | "todo" | "in_progress" | "done" | "canceled";
  timezone: string; scheduled_date: string | null; scheduled_time: string | null; scheduled_at: string | null;
  duration_minutes: number | null; timing_warning: boolean;
  area: { id: string; name: string } | null; project: { id: string; title: string } | null;
  goals: { id: string; title: string }[]; version: number;
  created_at: string; updated_at: string; completed_at: string | null; archived_at: string | null;
};
export type TaskResponse = { data: AgentTask };
export type AgentPrincipal = { tokenId: string; userId: string; canWrite: boolean; canReadJournal: boolean; canFinance: boolean };
