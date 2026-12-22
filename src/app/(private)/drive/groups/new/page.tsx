import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { dailyContext } from "@/features/daily/context";
import { DriveGroupForm } from "@/features/drive/components/forms";
export const metadata: Metadata = { title: "Novo grupo de arquivos" };
export default async function NewDriveGroupPage() {
  await dailyContext();
  return <><PageHeader><h1>Novo grupo</h1><ActionLink  href="/drive">Voltar ao Drive</ActionLink></PageHeader><Panel className="skill-workspace"><DriveGroupForm /></Panel></>;
}
