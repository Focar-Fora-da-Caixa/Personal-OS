import { pepuOrigin, type ExtensionBootstrap } from "../../../src/features/browser-extension/contracts";
export type StoredConnection = { token: string; expiresAt: string; data?: ExtensionBootstrap; refreshedAt?: number; shortcutsRevision?: string };
export async function getConnection(): Promise<StoredConnection | undefined> { return (await chrome.storage.local.get("connection")).connection as StoredConnection | undefined; }
export async function startConnection() {
  const request = crypto.randomUUID(), bytes = crypto.getRandomValues(new Uint8Array(32));
  const base64 = (value: Uint8Array) => btoa(String.fromCharCode(...value)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const verifier = base64(bytes), challenge = base64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  await chrome.storage.session.set({ pendingConnection: { request, verifier, expiresAt: Date.now() + 600000 } });
  await chrome.tabs.create({ url: `${pepuOrigin}/extension/connect?${new URLSearchParams({ request, challenge, scope: "shortcuts" })}` });
}
export async function extensionFetch(path: "bootstrap" | "disconnect" | "shortcuts", token: string, payload?: unknown) {
  return fetch(`${pepuOrigin}/api/v1/extension/${path}`, { method: path === "bootstrap" ? "GET" : "POST", credentials: "omit", cache: "no-store", headers: { Authorization: `Bearer ${token}`, ...(payload ? { "Content-Type": "application/json" } : {}) }, ...(payload ? { body: JSON.stringify(payload) } : {}), signal: AbortSignal.timeout(12000) });
}
export async function disconnect() {
  const current = await getConnection();
  await chrome.storage.session.remove("pendingConnection");
  await chrome.storage.local.remove("connection");
  if (current) { try { await extensionFetch("disconnect", current.token); } catch { /* Local credentials were already removed; remote revocation is available in Pepu settings. */ } }
}
