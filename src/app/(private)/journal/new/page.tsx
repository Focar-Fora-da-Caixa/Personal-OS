import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { dailyContext } from "@/features/daily/context";
import { civilDate } from "@/features/daily/domain";
import { JournalForm } from "@/features/journal/components/form";
import { journalOptions } from "@/features/journal/repository";
export const metadata: Metadata = { title: "Novo registro · Diário" };
export default async function NewJournalPage({ searchParams }: { searchParams: Promise<{ date?: string; goal?: string; project?: string; review?: string }> }) {
  const { db, userId, today } = await dailyContext(), query = await searchParams;
  const options = await journalOptions(db, userId);
  return <><PageHeader><h1>Novo registro</h1><ActionLink  href="/journal">Voltar ao diário</ActionLink></PageHeader><Panel className="journal-workspace"><JournalForm date={civilDate.safeParse(query.date).data ?? today} options={options} initialLinks={query} /></Panel></>;
}
