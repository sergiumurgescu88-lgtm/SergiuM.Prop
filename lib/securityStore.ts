import crypto from 'node:crypto';
import net from 'node:net';

/* ============================================================================
 * Rate Limiting (Sliding Window)
 * ========================================================================== */

interface RateBucket {
  timestamps: number[];
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const AUTH_WINDOW_MS = 15 * 60 * 1000;
const AUTH_MAX_REQUESTS = 10;

const API_IP_WINDOW_MS = 60 * 1000;
const API_IP_MAX_REQUESTS = 100;

const API_USER_WINDOW_MS = 60 * 60 * 1000;
const API_USER_MAX_REQUESTS = 1000;

/* ============================================================================
 * Account Lockout (5 Failed Attempts -> 15-Minute Lockout)
 * ========================================================================== */

export const MAX_FAILED_AUTH_ATTEMPTS = 5;
export const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

interface FailedAuthRecord {
  attempts: number;
  firstFailedAt: number;
  lockedUntil: number | null;
}

/* ============================================================================
 * Immutable Hash-Chained Security & Trade Audit Log
 * ========================================================================== */

export type AuditCategory = 'auth' | 'trade' | 'security' | 'compliance' | 'admin';
export type AuditSeverity = 'info' | 'warn' | 'critical';

export interface SecurityAuditEntry {
  id: string;
  sequence: number;
  timestamp: string;
  category: AuditCategory;
  action: string;
  actorId: string;
  ip: string;
  severity: AuditSeverity;
  metadata?: Record<string, unknown>;
  prevHash: string;
  hash: string;
}

export interface CookieConsentRecord {
  userId: string;
  essential: boolean;
  analytics: boolean;
  preferences: boolean;
  updatedAt: string;
}

const globalSecurityStore = globalThis as typeof globalThis & {
  __aurumRateBuckets?: Map<string, RateBucket>;
  __aurumLockouts?: Map<string, FailedAuthRecord>;
  __aurumAuditLog?: SecurityAuditEntry[];
  __aurumIpWhitelists?: Map<string, string[]>;
  __aurumCookieConsents?: Map<string, CookieConsentRecord>;
};

const rateBuckets = (globalSecurityStore.__aurumRateBuckets ??= new Map());
const lockoutsByEmail = (globalSecurityStore.__aurumLockouts ??= new Map());
const auditLog = (globalSecurityStore.__aurumAuditLog ??= []);
const ipWhitelists = (globalSecurityStore.__aurumIpWhitelists ??= new Map());
const cookieConsents = (globalSecurityStore.__aurumCookieConsents ??= new Map());

const MAX_AUDIT_ENTRIES = 2000;

export function normalizeClientIp(rawIp: string | undefined): string {
  if (!rawIp) return '127.0.0.1';
  const first = rawIp.split(',')[0]?.trim() || '127.0.0.1';
  if (first.startsWith('::ffff:')) return first.slice(7);
  if (first === '::1') return '127.0.0.1';
  return first;
}

function checkSlidingWindow(
  bucketKey: string,
  limit: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();
  const cutoff = now - windowMs;
  const entry: RateBucket = rateBuckets.get(bucketKey) ?? { timestamps: [] };
  entry.timestamps = entry.timestamps.filter((ts: number) => ts > cutoff);

  if (entry.timestamps.length >= limit) {
    const oldest = entry.timestamps[0] ?? now;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    rateBuckets.set(bucketKey, entry);
    return {
      allowed: false,
      limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  entry.timestamps.push(now);
  rateBuckets.set(bucketKey, entry);

  const oldest = entry.timestamps[0] ?? now;
  return {
    allowed: true,
    limit,
    remaining: Math.max(0, limit - entry.timestamps.length),
    resetAt: oldest + windowMs,
    retryAfterSeconds: 0,
  };
}

export function checkAuthRateLimit(ip: string): RateLimitResult {
  return checkSlidingWindow(
    `auth:${normalizeClientIp(ip)}`,
    AUTH_MAX_REQUESTS,
    AUTH_WINDOW_MS
  );
}

export function checkApiIpRateLimit(ip: string): RateLimitResult {
  return checkSlidingWindow(
    `api_ip:${normalizeClientIp(ip)}`,
    API_IP_MAX_REQUESTS,
    API_IP_WINDOW_MS
  );
}

export function checkApiUserRateLimit(userId: string): RateLimitResult {
  return checkSlidingWindow(
    `api_user:${userId}`,
    API_USER_MAX_REQUESTS,
    API_USER_WINDOW_MS
  );
}

/* ============================================================================
 * Account Lockout Helpers
 * ========================================================================== */

export function getAccountLockoutStatus(email: string): {
  locked: boolean;
  attempts: number;
  remainingAttempts: number;
  lockedUntil: number | null;
  retryAfterSeconds: number;
} {
  const key = email.trim().toLowerCase();
  const rec = lockoutsByEmail.get(key);
  if (!rec) {
    return {
      locked: false,
      attempts: 0,
      remainingAttempts: MAX_FAILED_AUTH_ATTEMPTS,
      lockedUntil: null,
      retryAfterSeconds: 0,
    };
  }

  const now = Date.now();
  if (rec.lockedUntil && rec.lockedUntil > now) {
    return {
      locked: true,
      attempts: rec.attempts,
      remainingAttempts: 0,
      lockedUntil: rec.lockedUntil,
      retryAfterSeconds: Math.max(1, Math.ceil((rec.lockedUntil - now) / 1000)),
    };
  }

  if (rec.lockedUntil && rec.lockedUntil <= now) {
    lockoutsByEmail.delete(key);
    return {
      locked: false,
      attempts: 0,
      remainingAttempts: MAX_FAILED_AUTH_ATTEMPTS,
      lockedUntil: null,
      retryAfterSeconds: 0,
    };
  }

  return {
    locked: false,
    attempts: rec.attempts,
    remainingAttempts: Math.max(0, MAX_FAILED_AUTH_ATTEMPTS - rec.attempts),
    lockedUntil: null,
    retryAfterSeconds: 0,
  };
}

export function recordAuthFailure(params: {
  email: string;
  ip: string;
  reason: string;
}): {
  locked: boolean;
  attempts: number;
  remainingAttempts: number;
  retryAfterSeconds: number;
} {
  const key = params.email.trim().toLowerCase();
  const now = Date.now();
  const existing = lockoutsByEmail.get(key);
  const isStale =
    existing && !existing.lockedUntil && now - existing.firstFailedAt > ACCOUNT_LOCKOUT_MS;

  const nextAttempts = isStale || !existing ? 1 : existing.attempts + 1;
  const shouldLock = nextAttempts >= MAX_FAILED_AUTH_ATTEMPTS;
  const lockedUntil = shouldLock ? now + ACCOUNT_LOCKOUT_MS : null;

  lockoutsByEmail.set(key, {
    attempts: nextAttempts,
    firstFailedAt: isStale || !existing ? now : existing.firstFailedAt,
    lockedUntil,
  });

  recordSecurityAudit({
    category: 'auth',
    action: shouldLock ? 'ACCOUNT_LOCKED' : 'LOGIN_FAILED',
    actorId: key,
    ip: params.ip,
    severity: shouldLock ? 'critical' : 'warn',
    metadata: {
      attempts: nextAttempts,
      reason: params.reason,
      lockoutMinutes: shouldLock ? 15 : 0,
    },
  });

  return {
    locked: shouldLock,
    attempts: nextAttempts,
    remainingAttempts: Math.max(0, MAX_FAILED_AUTH_ATTEMPTS - nextAttempts),
    retryAfterSeconds: shouldLock ? Math.ceil(ACCOUNT_LOCKOUT_MS / 1000) : 0,
  };
}

export function clearAuthFailures(email: string): void {
  lockoutsByEmail.delete(email.trim().toLowerCase());
}

/* ============================================================================
 * Immutable Hash-Chained Audit Log & Alert Dispatch
 * ========================================================================== */

function computeAuditHash(
  prevHash: string,
  payload: Omit<SecurityAuditEntry, 'prevHash' | 'hash'>
): string {
  const serialized = JSON.stringify({
    prevHash,
    id: payload.id,
    sequence: payload.sequence,
    timestamp: payload.timestamp,
    category: payload.category,
    action: payload.action,
    actorId: payload.actorId,
    ip: payload.ip,
    severity: payload.severity,
    metadata: payload.metadata ?? null,
  });
  return crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
}

function dispatchCriticalAlert(entry: SecurityAuditEntry): void {
  const webhookUrl = process.env['SECURITY_ALERT_WEBHOOK_URL']?.trim();
  if (!webhookUrl) return;

  try {
    const parsed = new URL(webhookUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return;
  } catch {
    return;
  }

  void fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      source: 'AurumDesk Security Monitor',
      severity: entry.severity,
      action: entry.action,
      actorId: entry.actorId,
      ip: entry.ip,
      timestamp: entry.timestamp,
      metadata: entry.metadata,
    }),
    signal: AbortSignal.timeout(4000),
  }).catch(() => {
    // Non-blocking alert dispatch failure
  });
}

export function recordSecurityAudit(input: {
  category: AuditCategory;
  action: string;
  actorId: string;
  ip?: string;
  severity?: AuditSeverity;
  metadata?: Record<string, unknown>;
}): SecurityAuditEntry {
  const last = auditLog[auditLog.length - 1];
  const prevHash = last?.hash ?? 'GENESIS_AURUMDESK_AUDIT_V1';
  const sequence = (last?.sequence ?? 0) + 1;

  const base: Omit<SecurityAuditEntry, 'prevHash' | 'hash'> = {
    id: `aud_${crypto.randomBytes(6).toString('hex')}`,
    sequence,
    timestamp: new Date().toISOString(),
    category: input.category,
    action: input.action,
    actorId: input.actorId,
    ip: normalizeClientIp(input.ip),
    severity: input.severity ?? 'info',
    metadata: input.metadata,
  };

  const hash = computeAuditHash(prevHash, base);
  const entry: SecurityAuditEntry = {
    ...base,
    prevHash,
    hash,
  };

  auditLog.push(entry);
  if (auditLog.length > MAX_AUDIT_ENTRIES) {
    // Keep anchor entry at index 0 intact or drop oldest window cleanly
    auditLog.shift();
  }

  if (entry.severity === 'critical') {
    dispatchCriticalAlert(entry);
  }

  return entry;
}

export function verifyAuditChain(): { valid: boolean; totalChecked: number } {
  if (auditLog.length === 0) return { valid: true, totalChecked: 0 };

  for (let i = 0; i < auditLog.length; i += 1) {
    const curr = auditLog[i]!;
    if (i > 0) {
      const prev = auditLog[i - 1]!;
      if (curr.prevHash !== prev.hash) {
        return { valid: false, totalChecked: i + 1 };
      }
    }
    const recomputed = computeAuditHash(curr.prevHash, {
      id: curr.id,
      sequence: curr.sequence,
      timestamp: curr.timestamp,
      category: curr.category,
      action: curr.action,
      actorId: curr.actorId,
      ip: curr.ip,
      severity: curr.severity,
      metadata: curr.metadata,
    });
    if (recomputed !== curr.hash) {
      return { valid: false, totalChecked: i + 1 };
    }
  }
  return { valid: true, totalChecked: auditLog.length };
}

export function getSecurityLogs(options?: {
  category?: AuditCategory;
  actorId?: string;
  limit?: number;
}): SecurityAuditEntry[] {
  const limit = Math.min(200, Math.max(1, options?.limit ?? 50));
  const filtered = auditLog.filter((entry) => {
    if (options?.category && entry.category !== options.category) return false;
    if (options?.actorId && entry.actorId !== options.actorId) return false;
    return true;
  });
  return filtered.slice(-limit).reverse();
}

export function scrubActorFromAuditMetadata(actorId: string): void {
  const redactedActor = `erased_${crypto.createHash('sha256').update(actorId).digest('hex').slice(0, 12)}`;
  for (const entry of auditLog) {
    if (entry.actorId === actorId) {
      entry.actorId = redactedActor;
    }
  }
}

/* ============================================================================
 * IP Whitelist for Trading Execution
 * ========================================================================== */

function ipToInt(ip: string): number | null {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return null;
    return ((parts[0]! << 24) | (parts[1]! << 16) | (parts[2]! << 8) | parts[3]!) >>> 0;
  }
  return null;
}

function isIpMatchingRule(ip: string, rule: string): boolean {
  const normalizedIp = normalizeClientIp(ip);
  const normalizedRule = rule.trim();
  if (!normalizedRule) return false;
  if (normalizedIp === normalizedRule) return true;

  if (normalizedRule.includes('/')) {
    const [cidrBase, prefixRaw] = normalizedRule.split('/');
    const prefix = Number(prefixRaw);
    const ipInt = ipToInt(normalizedIp);
    const baseInt = cidrBase ? ipToInt(normalizeClientIp(cidrBase)) : null;
    if (
      ipInt !== null &&
      baseInt !== null &&
      Number.isInteger(prefix) &&
      prefix >= 0 &&
      prefix <= 32
    ) {
      const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
      return (ipInt & mask) === (baseInt & mask);
    }
  }

  return false;
}

export function getUserIpWhitelist(userId: string): string[] {
  return [...(ipWhitelists.get(userId) ?? [])];
}

export function setUserIpWhitelist(userId: string, ips: string[]): string[] {
  const cleaned = Array.from(
    new Set(
      ips
        .map((ip) => ip.trim())
        .filter((ip) => ip.length > 0 && ip.length <= 64)
    )
  ).slice(0, 30);

  if (cleaned.length === 0) {
    ipWhitelists.delete(userId);
  } else {
    ipWhitelists.set(userId, cleaned);
  }
  return cleaned;
}

export function isIpAllowedForTrading(userId: string, rawIp: string): boolean {
  const envAllowlist =
    process.env['TRADING_IP_WHITELIST']
      ?.split(',')
      .map((s) => s.trim())
      .filter(Boolean) ?? [];
  const userRules = ipWhitelists.get(userId) ?? [];
  const combined = [...envAllowlist, ...userRules];

  if (combined.length === 0) return true;
  return combined.some((rule) => isIpMatchingRule(rawIp, rule));
}

/* ============================================================================
 * GDPR Cookie Consent Registry
 * ========================================================================== */

export function saveCookieConsent(input: {
  userId: string;
  analytics: boolean;
  preferences: boolean;
}): CookieConsentRecord {
  const rec: CookieConsentRecord = {
    userId: input.userId,
    essential: true,
    analytics: Boolean(input.analytics),
    preferences: Boolean(input.preferences),
    updatedAt: new Date().toISOString(),
  };
  cookieConsents.set(input.userId, rec);
  return rec;
}

export function getCookieConsent(userId: string): CookieConsentRecord | null {
  return cookieConsents.get(userId) ?? null;
}

export function deleteUserSecurityState(userId: string, email?: string): void {
  ipWhitelists.delete(userId);
  cookieConsents.delete(userId);
  if (email) {
    lockoutsByEmail.delete(email.trim().toLowerCase());
  }
  scrubActorFromAuditMetadata(userId);
}
