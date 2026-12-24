import { pepuOrigin } from "../../../src/features/browser-extension/contracts";
import { getConnection, extensionFetch } from "./connection";
void chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
let connecting = false;
chrome.runtime.onMessageExternal.addListener((message: unknown, sender, sendResponse) => {
  const url = sender.url ? new URL(sender.url) : null;
  if (!url || url.origin !== pepuOrigin || url.pathname !== "/extension/connect" || sender.frameId !== 0) return;
  if (!message || typeof message !== "object" || !("type" in message) || message.type !== "PEPU_CONNECT" || !("request" in message) || typeof message.request !== "string" || !("code" in message) || typeof message.code !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(message.code)) return;
  if (connecting) { sendResponse({ ok: false }); return; }
  connecting = true;
  void (async () => {
    const pending = (await chrome.storage.session.get("pendingConnection")).pendingConnection as { request: string; verifier: string; expiresAt: number } | undefined;
    if (!pending || pending.request !== message.request || pending.expiresAt <= Date.now()) { sendResponse({ ok: false }); return; }
    // This worker serializes callbacks; keep request intent until exchange completes.
    const response = await fetch(`${pepuOrigin}/api/v1/extension/token`, { method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: message.code, verifier: pending.verifier }), signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error();
    const next = await response.json() as { token: string; expiresAt: string };
    if (!/^[A-Za-z0-9_-]{43}$/.test(next.token) || !Number.isFinite(Date.parse(next.expiresAt))) throw new Error();
    const latest = (await chrome.storage.session.get("pendingConnection")).pendingConnection as { request: string } | undefined;
    if (latest?.request !== pending.request) { await extensionFetch("disconnect", next.token).catch(() => undefined); sendResponse({ ok: false }); return; }
    await chrome.storage.session.remove("pendingConnection");
    const previous = await getConnection();
    await chrome.storage.local.set({ connection: next });
    if (previous) { try { await extensionFetch("disconnect", previous.token); } catch { /* Can revoke the old device in settings. */ } }
    sendResponse({ ok: true });
  })().catch(() => sendResponse({ ok: false })).finally(() => { connecting = false; });
  return true;
});
