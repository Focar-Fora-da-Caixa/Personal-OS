import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { requireUserSession } from "@/lib/auth/server";
import { SearchWorkspace } from "@/features/search/components/workspace";
export const metadata: Metadata = { title: "Buscar" };
export default async function SearchPage() {
  const { user } = await requireUserSession();
  return <><PageHeader><h1>Buscar</h1></PageHeader><SearchWorkspace key={user.id} /></>;
}
