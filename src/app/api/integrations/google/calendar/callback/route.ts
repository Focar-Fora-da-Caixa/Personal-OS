import { NextResponse } from "next/server";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { finishAuthorizationWithReturn } from "@/features/calendar/repository";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const { config } = readConfig();
  if (!config) return new Response("Configuração indisponível.", { status: 503 });
  const current = await getUserSession();
  let target = "/login";
  if (current) {
    let notice = "failed", returnTo: string | undefined;
    try { const result = await finishAuthorizationWithReturn(getDatabase(), config, current.user.id, current.session.id, current.user.email, new URL(request.url).searchParams); notice = result.status; returnTo = result.returnTo; } catch { /* Never expose codes, tokens, query strings or provider messages. */ }
    target = notice === "connected" && returnTo === "/calendar/events/new" ? returnTo : `/calendar?provider=google&${notice === "connected" ? "manage=1&" : ""}notice=${notice}`;
  }
  const response = NextResponse.redirect(new URL(target, config.BETTER_AUTH_URL), 303);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
