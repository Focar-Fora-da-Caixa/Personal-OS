import type { Metadata } from "next";
import Link from "next/link";
import { dailyContext } from "@/features/daily/context";
import { DriveGroupForm } from "@/features/drive/components/forms";
export const metadata: Metadata = { title: "Novo grupo de arquivos" };
export default async function NewDriveGroupPage() {
  await dailyContext();
  return <><div className="page-heading"><h1>Novo grupo</h1><Link className="text-link" href="/drive">Voltar ao Drive</Link></div><section className="panel skill-workspace"><DriveGroupForm /></section></>;
}
