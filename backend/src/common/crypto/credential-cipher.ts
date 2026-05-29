/**
 * Symmetric encryption-at-rest for third-party integration credentials
 * (currently ATS API tokens). Used by AtsSyncService so a leaked database
 * dump never exposes a customer's live ATS token in plaintext.
 *
 * Design:
 *   - Algorithm: AES-256-GCM (authenticated encryption — tamper-evident).
 *   - Key: derived from `ATS_CREDENTIAL_KEY` via SHA-256 so any sufficiently
 *     high-entropy secret string yields a valid 32-byte key without forcing
 *     operators to hand-generate exactly-32-byte material. The secret itself
 *     must still be a strong, randomly-generated value kept out of source.
 *   - Wire format: `v1:<iv b64>:<authTag b64>:<ciphertext b64>`. The version
 *     prefix lets us rotate the algorithm/key-derivation later without
 *     guessing how an old blob was produced.
 *
 * The key is resolved lazily (per-call) rather than at module load so the app
 * boots fine without ATS configured; only an actual encrypt/decrypt attempt
 * requires the env var, and it fails loudly with a clear message if absent.
 */
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_BYTES = 12; // 96-bit nonce — the GCM standard.
const VERSION = 'v1';

/**
 * Resolve the 32-byte AES key from `ATS_CREDENTIAL_KEY`. Throws if the env var
 * is missing/empty so a misconfiguration surfaces immediately instead of
 * silently storing recoverable plaintext.
 */
function resolveKey(): Buffer {
  const secret = process.env.ATS_CREDENTIAL_KEY;
  if (!secret || secret.trim().length === 0) {
    throw new Error(
      'ATS_CREDENTIAL_KEY is not set — cannot encrypt/decrypt ATS credentials. ' +
        'Set a strong, random secret in the environment.',
    );
  }
  return createHash('sha256').update(secret).digest();
}

/**
 * Encrypt a plaintext credential string into the versioned wire format.
 * A fresh random IV is generated per call, so encrypting the same value
 * twice yields different ciphertext (no deterministic-encryption leak).
 */
export function encryptCredential(plaintext: string): string {
  const key = resolveKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return [
    VERSION,
    iv.toString('base64'),
    authTag.toString('base64'),
    ciphertext.toString('base64'),
  ].join(':');
}

/**
 * Decrypt a wire-format string produced by {@link encryptCredential}. Throws
 * on a malformed blob, an unknown version, or a failed authentication tag
 * (tampering / wrong key).
 */
export function decryptCredential(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4) {
    throw new Error('Malformed encrypted credential payload');
  }
  const [version, ivB64, tagB64, dataB64] = parts;
  if (version !== VERSION) {
    throw new Error(`Unsupported credential payload version: ${version}`);
  }
  const key = resolveKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(dataB64, 'base64');

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return plaintext.toString('utf8');
}
