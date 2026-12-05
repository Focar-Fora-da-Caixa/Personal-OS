import { NextResponse } from "next/server";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { sheetsConnection } from "@/features/sheets/connection";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const { config } = readConfig(); if (!config) return new Response("Configuração indisponível.", { status: 503 });
  const current = await getUserSession(); let target = "/login";
  if (current) {
    let notice = "failed";
    try { notice = await sheetsConnection.finishAuthorization(getDatabase(), config, current.user.id, current.session.id, current.user.email, new URL(request.url).searchParams); } catch { /* No provider secrets or callback query strings in responses. */ }
    target = `/finance/sheets?notice=${notice}`;
  }
  const response = NextResponse.redirect(new URL(target, config.BETTER_AUTH_URL), 303);
  response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer"); return response;
}
