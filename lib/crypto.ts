import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// AES-256-GCM untuk teks email asli. Kunci dari RAW_ENC_KEY; bila belum diisi, diturunkan dari service role key.
function key(): Buffer {
  const secret = process.env.RAW_ENC_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("RAW_ENC_KEY atau SUPABASE_SERVICE_ROLE_KEY belum diisi");
  return createHash("sha256").update(secret).digest();
}

export function encryptText(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), ct.toString("base64")].join(":");
}

/** null bila format salah atau kunci berbeda (mis. RAW_ENC_KEY diganti). */
export function decryptText(payload: string | null | undefined): string | null {
  if (!payload) return null;
  try {
    const [v, iv, tag, ct] = payload.split(":");
    if (v !== "v1") return null;
    const d = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(ct, "base64")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
