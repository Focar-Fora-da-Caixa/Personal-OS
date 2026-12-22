import { Panel } from "@/components/ui/panel";
import { ActionLink } from "@/components/ui/action-link";
import { PageHeader } from "@/components/ui/headings";
import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";
import { HomeLayoutForm } from "@/features/home/components/layout-form";
export const metadata: Metadata = { title: "Sua Home" };
export default async function HomeSettingsPage() {
  const { user } = await requireUserSession(), db = getDatabase();
  const [settings] = await db.select().from(preferences).where(eq(preferences.userId, user.id));
  return <><PageHeader><h1>Sua Home</h1><ActionLink  href="/">Voltar ao início</ActionLink></PageHeader><Panel className="home-layout-panel"><HomeLayoutForm value={settings.homeLayout} version={settings.version} /></Panel></>;
}
