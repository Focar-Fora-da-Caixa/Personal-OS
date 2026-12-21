import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { HomeLayoutForm } from "@/features/home/components/layout-form";
export const metadata: Metadata = { title: "Sua Home" };
export default async function HomeSettingsPage() {
  const { user } = await requireUserSession(), db = getDatabase();
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  return <><PageHeader><h1>Sua Home</h1><Link className="text-link" href="/">Voltar ao início</Link></PageHeader><section className="panel home-layout-panel"><HomeLayoutForm value={settings.homeLayout} version={settings.version} /></section></>;
}
