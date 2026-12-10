import crypto from 'node:crypto';

const globalVaultStore = globalThis as typeof globalThis & {
  __aurumEncryptionKey?: Buffer;
};

function getMasterEncryptionKey(): Buffer {
  if (globalVaultStore.__aurumEncryptionKey) {
    return globalVaultStore.__aurumEncryptionKey;
  }

  const raw = process.env['ENCRYPTION_MASTER_KEY']?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      globalVaultStore.__aurumEncryptionKey = Buffer.from(raw, 'hex');
      return globalVaultStore.__aurumEncryptionKey;
    }
    globalVaultStore.__aurumEncryptionKey = crypto
      .createHash('sha256')
      .update(raw, 'utf8')
      .digest();
    return globalVaultStore.__aurumEncryptionKey;
  }

  // Ephemeral CSPRNG fallback key when ENCRYPTION_MASTER_KEY is unset
  globalVaultStore.__aurumEncryptionKey = crypto.randomBytes(32);
  return globalVaultStore.__aurumEncryptionKey;
}

export interface EncryptedBlob {
  alg: 'aes-256-gcm';
  iv: string;
  tag: string;
  ciphertext: string;
}

export function encryptSecret(plaintext: string): EncryptedBlob {
  const key = getMasterEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}

export function decryptSecret(blob: EncryptedBlob | null | undefined): string {
  if (!blob || blob.alg !== 'aes-256-gcm') return '';
  const key = getMasterEncryptionKey();
  const iv = Buffer.from(blob.iv, 'base64');
  const tag = Buffer.from(blob.tag, 'base64');
  const ciphertext = Buffer.from(blob.ciphertext, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/* ============================================================================
 * RFC 6238 TOTP (Time-Based One-Time Password)
 * ========================================================================== */

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i += 1) {
    value = (value << 8) | buffer[i]!;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]!);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(bytes = 20): string {
  return base32Encode(crypto.randomBytes(bytes));
}

export function generateHotpToken(
  secretBase32: string,
  counter: number,
  digits = 6
): string {
  const key = base32Decode(secretBase32);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter), 0);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binCode =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  const otp = binCode % Math.pow(10, digits);
  return String(otp).padStart(digits, '0');
}

export function computeTotpCode(
  secretBase32: string,
  timestampMs = Date.now(),
  periodSec = 30
): string {
  const counter = Math.floor(timestampMs / 1000 / periodSec);
  return generateHotpToken(secretBase32, counter, 6);
}

export function verifyTotpCode(
  secretBase32: string,
  candidateCode: string,
  windowSteps = 1,
  timestampMs = Date.now()
): boolean {
  const normalized = candidateCode.replace(/\s+/g, '').trim();
  if (!/^\d{6}$/.test(normalized)) return false;

  const counter = Math.floor(timestampMs / 1000 / 30);
  const actualBuf = Buffer.from(normalized, 'utf8');

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const expected = generateHotpToken(secretBase32, counter + delta, 6);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return true;
    }
  }
  return false;
}

export function buildOtpAuthUri(params: {
  secret: string;
  accountEmail: string;
  issuer?: string;
}): string {
  const issuer = params.issuer ?? 'AurumDesk';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(params.accountEmail)}`;
  const qs = new URLSearchParams({
    secret: params.secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${qs.toString()}`;
}

/* ============================================================================
 * Recursive Input Sanitization
 * ========================================================================== */

const SKIP_SANITIZE_KEYS = new Set([
  'password',
  'newPassword',
  'currentPassword',
  'clientSecret',
  'accessToken',
  'refreshToken',
  'passcode',
  'videoBase64',
]);

export function sanitizeString(value: string): string {
  return value
    .replace(/\0/g, '')
    .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/javascript:/gi, '')
    .trimEnd();
}

export function sanitizeInputValue<T>(value: T, keyName?: string): T {
  if (keyName && SKIP_SANITIZE_KEYS.has(keyName)) {
    return value;
  }
  if (typeof value === 'string') {
    return sanitizeString(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInputValue(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (k.startsWith('$')) continue;
      out[k] = sanitizeInputValue(v, k);
    }
    return out as T;
  }
  return value;
}
