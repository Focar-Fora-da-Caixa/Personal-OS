import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { readConfig } from "@/lib/env";
import { refreshDriveFile } from "@/features/drive/service";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const { config } = readConfig();
  if (!config) return new Response("Indisponível.", { status: 503 });
  const current = await getUserSession();
  if (!current) return new Response("Entre para abrir o arquivo.", { status: 401, headers: { "Cache-Control": "private, no-store" } });
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Acesso indisponível.", { status: 403 });
  const id = z.uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return new Response("Atalho inválido.", { status: 400 });
  let target = new URL("/drive/" + id.data + "?notice=unavailable", config.BETTER_AUTH_URL).href;
  try { target = await refreshDriveFile(getDatabase(), config, current.user.id, id.data, true); } catch { /* Never expose provider bodies, credentials or metadata to another account. */ }
  const response = NextResponse.redirect(target, 303);
  response.headers.set("Cache-Control", "private, no-store"); response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
