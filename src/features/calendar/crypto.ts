import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";

export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const sessionBinding = (secret: string, user: string, session: string) => createHmac("sha256", secret).update(JSON.stringify(["calendar-session-v1", user, session])).digest("hex");
function key(secret: string) {
  if (secret.length < 32) throw new Error("Invalid encryption key");
  return Buffer.from(hkdfSync("sha256", secret, "personal-os", "google-credentials-v1", 32));
}
export function seal(secret: string, context: string, plaintext: string) {
  const nonce = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(secret), nonce);
  cipher.setAAD(Buffer.from(context));
  const body = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64url"), body.toString("base64url"), cipher.getAuthTag().toString("base64url")].join(".");
}
export function unseal(secret: string, context: string, value: string) {
  const [version, iv, body, tag, extra] = value.split(".");
  if (version !== "v1" || !iv || !body || !tag || extra) throw new Error("Invalid credential");
  const nonce = Buffer.from(iv, "base64url"), authTag = Buffer.from(tag, "base64url");
  if (nonce.length !== 12 || authTag.length !== 16) throw new Error("Invalid credential");
  const decipher = createDecipheriv("aes-256-gcm", key(secret), nonce);
  decipher.setAAD(Buffer.from(context)); decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}
export const credentialContext = (user: string, id: string, generation: number, purpose: string) => JSON.stringify([user, id, generation, purpose]);
