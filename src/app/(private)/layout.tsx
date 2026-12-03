import { eq } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { ensureUserDefaults } from "@/features/settings/bootstrap";
import { requireOwnerSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireOwnerSession();
  await ensureUserDefaults(getDatabase(), user.id);
  const [settings] = await getDatabase().select().from(preferences).where(eq(preferences.userId, user.id));
  return <AppShell name={user.name} theme={settings.theme}>{children}</AppShell>;
}
