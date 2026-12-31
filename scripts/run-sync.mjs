// Run from the hosting scheduler using the application's environment file.
const secret = process.env.PEPU_SYNC_SECRET;
const origin = process.env.BETTER_AUTH_URL;
if (!secret || secret.length < 32 || !origin) throw new Error("Configure the sync environment.");
let cursor = null;
let succeeded = 0;
let failed = 0;
do {
  const url = new URL("/api/internal/sync", origin);
  if (cursor) url.searchParams.set("after", cursor);
  const response = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(110000),
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!response.ok) throw new Error(`Sync failed (HTTP ${response.status}).`);
  const result = await response.json();
  succeeded += result.succeeded;
  failed += result.failed;
  if (result.next && result.next === cursor) throw new Error("Sync cursor did not advance.");
  cursor = result.next;
} while (cursor);
console.log(JSON.stringify({ job: "personal-sync", succeeded, failed }));
if (failed) process.exitCode = 1;
