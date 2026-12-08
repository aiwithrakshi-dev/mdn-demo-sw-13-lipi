import crypto from "node:crypto";

const ALG = "aes-256-gcm";
const IV_LEN = 12;

function getMasterKey(): Buffer {
  const raw =
    process.env.MASTER_KEY ||
    process.env.MANUS_JWT_SECRET ||
    process.env.SESSION_SECRET ||
    "lipi-demo-master-key-do-not-use-in-prod-32b";
  return crypto.createHash("sha256").update(raw).digest();
}

export function generateOrgDek(): Buffer {
  return crypto.randomBytes(32);
}

export function wrapDek(dek: Buffer, masterKey: Buffer = getMasterKey()): string {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALG, masterKey, iv);
  const enc = Buffer.concat([cipher.update(dek), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `k1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function unwrapDek(wrapped: string, masterKey: Buffer = getMasterKey()): Buffer {
  const parts = wrapped.split(":");
  if (parts.length !== 4 || parts[0] !== "k1") {
    throw new Error("Invalid wrapped DEK format");
  }
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");
  const decipher = crypto.createDecipheriv(ALG, masterKey, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function encryptString(plaintext: string, dek: Buffer): string {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALG, dek, iv);
  const enc = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("base64")}:${tag.toString("base64")}:${enc.toString("base64")}`;
}

export function decryptString(ciphertext: string | null | undefined, dek: Buffer): string {
  if (!ciphertext) return "";
  const parts = ciphertext.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid ciphertext envelope");
  }
  const iv = Buffer.from(parts[1], "base64");
  const tag = Buffer.from(parts[2], "base64");
  const data = Buffer.from(parts[3], "base64");
  const decipher = crypto.createDecipheriv(ALG, dek, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

export function encryptJson<T>(value: T, dek: Buffer): string {
  return encryptString(JSON.stringify(value), dek);
}

export function decryptJson<T>(ciphertext: string | null | undefined, dek: Buffer, fallback: T): T {
  if (!ciphertext) return fallback;
  try {
    return JSON.parse(decryptString(ciphertext, dek)) as T;
  } catch {
    return fallback;
  }
}

export function encryptBuffer(buf: Buffer, dek: Buffer): Buffer {
  const iv = crypto.randomBytes(IV_LEN);
  const cipher = crypto.createCipheriv(ALG, dek, iv);
  const enc = Buffer.concat([cipher.update(buf), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Envelope: [4 bytes magic "LP01"][12 bytes iv][16 bytes tag][ciphertext]
  return Buffer.concat([Buffer.from("LP01"), iv, tag, enc]);
}

export function decryptBuffer(envelope: Buffer, dek: Buffer): Buffer {
  if (envelope.subarray(0, 4).toString("utf8") !== "LP01") {
    throw new Error("Invalid encrypted file envelope");
  }
  const iv = envelope.subarray(4, 16);
  const tag = envelope.subarray(16, 32);
  const data = envelope.subarray(32);
  const decipher = crypto.createDecipheriv(ALG, dek, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]);
}

export function hashPhone(phone: string, dek: Buffer): string {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return crypto.createHmac("sha256", dek).update(digits).digest("hex");
}

export function extractPhoneLast4(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.slice(-4).padStart(4, "0");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}

export function rewrapDek(wrapped: string, oldMaster: Buffer, newMaster: Buffer): string {
  const dek = unwrapDek(wrapped, oldMaster);
  return wrapDek(dek, newMaster);
}
