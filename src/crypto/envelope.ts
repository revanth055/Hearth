import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

export interface CipherPayload {
  ivBase64: string;
  tagBase64: string;
  ciphertextBase64: string;
}

/**
 * FR6: Derives a 256-bit workspace key from a passphrase or shared workspace secret.
 * The relay never receives this key and stores only ciphertext envelopes.
 */
export function deriveWorkspaceKey(secret: string, workspaceId: string): Buffer {
  return scryptSync(secret, `hearth-workspace:${workspaceId}`, 32);
}

export function encryptBytes(plaintext: Uint8Array, key: Buffer): CipherPayload {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    ivBase64: iv.toString("base64"),
    tagBase64: tag.toString("base64"),
    ciphertextBase64: encrypted.toString("base64")
  };
}

export function decryptBytes(payload: CipherPayload, key: Buffer): Uint8Array {
  const iv = Buffer.from(payload.ivBase64, "base64");
  const tag = Buffer.from(payload.tagBase64, "base64");
  const ciphertext = Buffer.from(payload.ciphertextBase64, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return new Uint8Array(Buffer.concat([decipher.update(ciphertext), decipher.final()]));
}
