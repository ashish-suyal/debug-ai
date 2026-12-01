import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import type { InternalDiagnosis, SupportedLanguage } from "./types";

interface SealedPayload {
  fingerprint: string;
  diagnosis: InternalDiagnosis;
}

function deriveKey(secret: string): Buffer {
  return createHash("sha256")
    .update(`socratic-debug-ai:v1:${secret}`)
    .digest();
}

export function computeInputFingerprint(
  sourceCode: string,
  errorLog: string,
  language: SupportedLanguage,
): string {
  return createHash("sha256")
    .update(`${language}\n---\n${sourceCode}\n---\n${errorLog}`)
    .digest("hex");
}

export function sealDiagnosisToken(
  diagnosis: InternalDiagnosis,
  fingerprint: string,
  secret: string,
): string {
  const key = deriveKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = JSON.stringify({ fingerprint, diagnosis } satisfies SealedPayload);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, encrypted]).toString("base64url");
}

export function unsealDiagnosisToken(
  token: string,
  expectedFingerprint: string,
  secret: string,
): InternalDiagnosis | null {
  try {
    const raw = Buffer.from(token, "base64url");
    if (raw.length < 28) return null;

    const iv = raw.subarray(0, 12);
    const authTag = raw.subarray(12, 28);
    const ciphertext = raw.subarray(28);

    const key = deriveKey(secret);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(decrypted) as SealedPayload;
    if (
      parsed.fingerprint !== expectedFingerprint ||
      !parsed.diagnosis ||
      typeof parsed.diagnosis.bugCategory !== "string" ||
      !Array.isArray(parsed.diagnosis.progressiveHints) ||
      parsed.diagnosis.progressiveHints.length !== 3
    ) {
      return null;
    }

    return parsed.diagnosis;
  } catch {
    return null;
  }
}
