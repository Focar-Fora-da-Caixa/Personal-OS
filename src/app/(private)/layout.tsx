import { readGuide } from "@/features/guide/repository";
import { GuideBar } from "@/features/guide/components/bar";
import { mobileFavorites } from "@/features/experience/domain";
import { NicknamePrompt } from "@/features/experience/components/nickname-prompt";
import { eq } from "drizzle-orm";
import { AppShell } from "@/components/layout/app-shell";
import { requireUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { preferences } from "@/lib/db/schema";

export const dynamic = "force-dynamic";

export default async function PrivateLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUserSession();
  const [settings] = await getDatabase().select().from(preferences).where(eq(preferences.userId, user.id));
  const guide = await readGuide(getDatabase(), user.id, settings.timezone, settings.weekStartsOn);
  return <AppShell name={settings.nickname ?? user.name} theme={settings.theme} favorites={mobileFavorites(settings.mobileFavorites)}><GuideBar initial={guide} />{children}<NicknamePrompt nickname={settings.nickname} version={settings.version} userId={user.id} /></AppShell>;
}
