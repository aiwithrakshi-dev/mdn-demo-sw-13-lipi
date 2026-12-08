import fs from "node:fs/promises";
import path from "node:path";
import { encryptBuffer, decryptBuffer } from "./crypto";
import { ENV } from "../_core/env";

const LOCAL_STORAGE_ROOT = path.resolve(process.cwd(), ".lipi-storage");

async function putViaManusStorage(key: string, data: Buffer): Promise<boolean> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) return false;
  try {
    const base = ENV.forgeApiUrl.replace(/\/+$/, "");
    const url = new URL("v1/storage/upload", base + "/");
    url.searchParams.set("path", key);
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(data)], { type: "application/octet-stream" }), path.basename(key));
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
      body: form,
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function getViaManusStorage(key: string): Promise<Buffer | null> {
  if (!ENV.forgeApiUrl || !ENV.forgeApiKey) return null;
  try {
    const base = ENV.forgeApiUrl.replace(/\/+$/, "");
    const url = new URL("v1/storage/downloadUrl", base + "/");
    url.searchParams.set("path", key);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${ENV.forgeApiKey}` },
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { url?: string };
    if (!body.url) return null;
    const dl = await fetch(body.url);
    if (!dl.ok) return null;
    return Buffer.from(await dl.arrayBuffer());
  } catch {
    return null;
  }
}

export async function putEncryptedFile(key: string, plaintext: Buffer, dek: Buffer): Promise<string> {
  const safeKey = key.startsWith("private/") ? key : `private/${key}`;
  const encrypted = encryptBuffer(plaintext, dek);
  // Always persist encrypted locally so restarts in sandbox/tests are instant & reliable,
  // and mirror to Manus private storage when configured.
  const localPath = path.join(LOCAL_STORAGE_ROOT, safeKey);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, encrypted);
  await putViaManusStorage(safeKey, encrypted);
  return safeKey;
}

export async function getEncryptedFile(key: string, dek: Buffer): Promise<Buffer | null> {
  const safeKey = key.startsWith("private/") ? key : `private/${key}`;
  const localPath = path.join(LOCAL_STORAGE_ROOT, safeKey);
  try {
    const encrypted = await fs.readFile(localPath);
    return decryptBuffer(encrypted, dek);
  } catch {
    const remote = await getViaManusStorage(safeKey);
    if (!remote) return null;
    return decryptBuffer(remote, dek);
  }
}

export async function deleteEncryptedFile(key: string): Promise<void> {
  const safeKey = key.startsWith("private/") ? key : `private/${key}`;
  const localPath = path.join(LOCAL_STORAGE_ROOT, safeKey);
  try {
    await fs.unlink(localPath);
  } catch {
    // already removed
  }
}
