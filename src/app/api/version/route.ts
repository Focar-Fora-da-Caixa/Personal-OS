export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { version: process.env.NEXT_PUBLIC_PEPU_BUILD ?? null },
    { headers: { "Cache-Control": "no-store, private" } },
  );
}
