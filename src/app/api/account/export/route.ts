import { PRODUCT_FILE_PREFIX } from "@/lib/product";
import { getUserSession } from "@/lib/auth/server";
import { getDatabase } from "@/lib/db/client";
import { DomainError } from "@/lib/domain-error";
import { readAccountExport } from "@/features/data-export/repository";
import { checksum, jsonExport, MAX_EXPORT_BYTES } from "@/features/data-export/domain";
import { csvArchive } from "@/features/data-export/package";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
let generating = false;
const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export async function GET(request: Request) {
  const session = await getUserSession();
  if (!session) return Response.json({ error: "Entre para exportar seus dados." }, { status: 401, headers: privateHeaders });
  const site = request.headers.get("sec-fetch-site");
  if (site === "cross-site") return Response.json({ error: "Inicie a exportação nas Configurações do app." }, { status: 403, headers: privateHeaders });
  const format = new URL(request.url).searchParams.get("format") ?? "json";
  if (!["json", "csv"].includes(format)) return Response.json({ error: "Escolha JSON ou CSV." }, { status: 400, headers: privateHeaders });
  if (generating) return Response.json({ error: "Há uma exportação em andamento. Tente novamente em instantes." }, { status: 429, headers: { ...privateHeaders, "Retry-After": "5" } });
  generating = true;
  try {
    const data = await readAccountExport(getDatabase(), session.user.id), content = format === "json" ? Buffer.from(jsonExport(data), "utf8") : csvArchive(data);
    if (content.length > MAX_EXPORT_BYTES * 2) throw new DomainError("O arquivo excedeu o limite de download. Entre em contato para obter uma exportação completa.");
    const filename = `${PRODUCT_FILE_PREFIX}-dados-${data.exportedAt.slice(0, 10)}.${format === "json" ? "json" : "zip"}`;
    return new Response(new Uint8Array(content), { headers: { ...privateHeaders, "Content-Type": format === "json" ? "application/json; charset=utf-8" : "application/zip", "Content-Disposition": `attachment; filename="${filename}"`, "Content-Length": String(content.length), "X-Content-SHA256": checksum(content) } });
  } catch (error) { return Response.json({ error: error instanceof DomainError ? error.message : "Não foi possível exportar agora. Tente novamente." }, { status: error instanceof DomainError ? 422 : 500, headers: privateHeaders }); }
  finally { generating = false; }
}
