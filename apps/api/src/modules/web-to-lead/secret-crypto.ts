import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export interface EncryptedSecretPayload {
  encrypted: string;
  iv: string;
  authTag: string;
  preview: string;
}

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

export function maskSecretPreview(secret: string): string {
  if (secret.length <= 10) return "whsec_****";
  return `${secret.slice(0, 6)}...${secret.slice(-4)}`;
}

function parseMasterKey(hexKey: string): Buffer {
  const key = Buffer.from(hexKey, "hex");
  if (key.length !== 32) {
    throw new Error("WEBHOOK_ENCRYPTION_KEY must decode to exactly 32 bytes for AES-256-GCM");
  }
  return key;
}

export function encryptWebhookSecret(
  plaintext: string,
  masterKeyHex: string,
): EncryptedSecretPayload {
  const key = parseMasterKey(masterKeyHex);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    encrypted: encrypted.toString("base64"),
    iv: iv.toString("hex"),
    authTag: authTag.toString("hex"),
    preview: maskSecretPreview(plaintext),
  };
}

export function decryptWebhookSecret(
  payload: { encrypted: string; iv: string; authTag: string },
  masterKeyHex: string,
): string {
  const key = parseMasterKey(masterKeyHex);
  const iv = Buffer.from(payload.iv, "hex");
  const authTag = Buffer.from(payload.authTag, "hex");
  const encrypted = Buffer.from(payload.encrypted, "base64");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return decrypted.toString("utf8");
}

export function signWebhookPayload(
  rawBody: Buffer | string,
  timestampSeconds: number,
  secret: string,
): string {
  const payload = Buffer.concat([
    Buffer.from(`${timestampSeconds}.`, "utf8"),
    Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(rawBody, "utf8"),
  ]);
  const digest = createHmac("sha256", secret).update(payload).digest("hex");
  return `sha256=${digest}`;
}

export interface VerifyHmacResult {
  valid: boolean;
  reason?: string;
}

/**
 * Constant-time HMAC-SHA256 verification over `${timestamp}.${rawBody}` with replay window check.
 */
export function verifyWebhookSignature(params: {
  rawBody: Buffer | undefined;
  timestampHeader: string | undefined;
  signatureHeader: string | undefined;
  secret: string;
  toleranceSeconds?: number;
  nowMs?: number;
}): VerifyHmacResult {
  const toleranceSeconds = params.toleranceSeconds ?? 300;
  const nowSeconds = Math.floor((params.nowMs ?? Date.now()) / 1000);

  if (!params.rawBody || params.rawBody.length === 0) {
    return { valid: false, reason: "Missing raw request body" };
  }
  if (!params.timestampHeader || !params.signatureHeader) {
    return { valid: false, reason: "Missing signature or timestamp header" };
  }

  const parsedTs = Number(params.timestampHeader.trim());
  if (!Number.isFinite(parsedTs) || parsedTs <= 0) {
    return { valid: false, reason: "Invalid webhook timestamp header" };
  }
  // Support both Unix seconds and milliseconds cleanly
  const timestampSeconds = parsedTs > 1e12 ? Math.floor(parsedTs / 1000) : Math.floor(parsedTs);
  if (Math.abs(nowSeconds - timestampSeconds) > toleranceSeconds) {
    return { valid: false, reason: "Webhook timestamp outside allowed replay window" };
  }

  const providedHex = params.signatureHeader.trim().replace(/^sha256=/i, "");
  if (!/^[0-9a-fA-F]{64}$/.test(providedHex)) {
    return { valid: false, reason: "Malformed HMAC signature header" };
  }

  const expectedHex = createHmac("sha256", params.secret)
    .update(Buffer.concat([Buffer.from(`${timestampSeconds}.`, "utf8"), params.rawBody]))
    .digest("hex");

  const providedBuf = Buffer.from(providedHex, "hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  if (providedBuf.length !== expectedBuf.length || !timingSafeEqual(providedBuf, expectedBuf)) {
    return { valid: false, reason: "Invalid HMAC signature" };
  }

  return { valid: true };
}
