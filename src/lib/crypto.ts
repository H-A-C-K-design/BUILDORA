import crypto from "node:crypto";

function getKeyBuffer(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 32) {
    throw new Error(
      "ENCRYPTION_KEY must be configured with at least 32 characters to encrypt or decrypt secrets."
    );
  }
  return crypto.createHash("sha256").update(raw).digest();
}

/**
 * Encrypts sensitive configuration secrets (DB URLs, API tokens, deployment env vars)
 * with AES-256-GCM before persisting in PostgreSQL.
 */
export function encryptSecret(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const key = getKeyBuffer();
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64")}.${tag.toString("base64")}.${encrypted.toString("base64")}`;
}

/**
 * Decrypts an AES-256-GCM payload previously created by encryptSecret.
 */
export function decryptSecret(payload: string): string {
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret format.");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const key = getKeyBuffer();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function maskSecret(secret: string): string {
  if (!secret || secret.length < 6) return "••••••";
  return `${secret.slice(0, 3)}••••${secret.slice(-4)}`;
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
