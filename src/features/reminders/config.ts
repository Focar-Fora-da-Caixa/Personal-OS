import "server-only";
import { createECDH } from "node:crypto";

export function readPushConfig(env = process.env) {
  const publicKey = env.PEPU_PUSH_PUBLIC_KEY, privateKey = env.PEPU_PUSH_PRIVATE_KEY;
  if (!publicKey || !privateKey) return null;
  try {
    const key = createECDH("prime256v1");
    key.setPrivateKey(Buffer.from(privateKey, "base64url"));
    if (key.getPublicKey().toString("base64url") !== publicKey) return null;
    return { publicKey, privateKey, subject: "https://pepuos.com" };
  } catch { return null; }
}
