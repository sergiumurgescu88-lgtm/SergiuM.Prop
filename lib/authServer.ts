import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SubscriptionTier, User, UserRole } from '@/types';
import {
  buildOtpAuthUri,
  decryptSecret,
  encryptSecret,
  generateTotpSecret,
  verifyTotpCode,
  type EncryptedBlob,
} from '@/lib/cryptoVault';
import {
  clearAuthFailures,
  deleteUserSecurityState,
  getAccountLockoutStatus,
  recordAuthFailure,
  recordSecurityAudit,
} from '@/lib/securityStore';

export const ACCESS_TOKEN_COOKIE = 'aurum_access_token';
export const REFRESH_TOKEN_COOKIE = 'aurum_refresh_token';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const VERIFY_TTL_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;
const BCRYPT_ROUNDS = 12;

export class AuthError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    statusCode = 401,
    code = 'AUTH_ERROR',
    retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  subscription: SubscriptionTier;
  verified: boolean;
  totpEnabled: boolean;
  mandatory2faRequired: boolean;
  totpSecretEncrypted?: EncryptedBlob;
  totpPendingSecretEncrypted?: EncryptedBlob;
  avatar?: string;
  oauthProvider?: 'google' | 'github';
  createdAt: string;
}

export interface JwtAccessPayload {
  sub: string;
  email: string;
  role: UserRole;
  subscription: SubscriptionTier;
  type: 'access';
  jti: string;
  exp?: number;
  iat?: number;
}

export interface JwtRefreshPayload {
  sub: string;
  type: 'refresh';
  jti: string;
  exp?: number;
  iat?: number;
}

interface VerificationEntry {
  email: string;
  codeHash: string;
  expiresAt: number;
}

interface ResetEntry {
  userId: string;
  tokenHash: string;
  expiresAt: number;
}

const globalAuthStore = globalThis as typeof globalThis & {
  __aurumJwtAccessSecret?: string;
  __aurumJwtRefreshSecret?: string;
  __aurumUsers?: Map<string, StoredUserRecord>;
  __aurumEmailIndex?: Map<string, string>;
  __aurumVerifyCodes?: Map<string, VerificationEntry>;
  __aurumResetTokens?: Map<string, ResetEntry>;
  __aurumRevokedJtis?: Map<string, number>;
};

function getAccessSecret(): string {
  const fromEnv =
    process.env['JWT_ACCESS_SECRET'] || process.env['AUTH_SECRET'];
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (!globalAuthStore.__aurumJwtAccessSecret) {
    globalAuthStore.__aurumJwtAccessSecret = crypto
      .randomBytes(32)
      .toString('hex');
  }
  return globalAuthStore.__aurumJwtAccessSecret;
}

function getRefreshSecret(): string {
  const fromEnv = process.env['JWT_REFRESH_SECRET'];
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (!globalAuthStore.__aurumJwtRefreshSecret) {
    globalAuthStore.__aurumJwtRefreshSecret = crypto
      .randomBytes(32)
      .toString('hex');
  }
  return globalAuthStore.__aurumJwtRefreshSecret;
}

const usersById = (globalAuthStore.__aurumUsers ??= new Map());
const userIdByEmail = (globalAuthStore.__aurumEmailIndex ??= new Map());
const verifyCodesByEmail = (globalAuthStore.__aurumVerifyCodes ??= new Map());
const resetTokensByHash = (globalAuthStore.__aurumResetTokens ??= new Map());
const revokedJtis = (globalAuthStore.__aurumRevokedJtis ??= new Map());

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function sanitizeUser(record: StoredUserRecord): User & {
  username: string;
  verified: boolean;
  totpEnabled: boolean;
  mandatory2faRequired: boolean;
} {
  return {
    id: record.id,
    email: record.email,
    name: record.name,
    username: record.username,
    avatar: record.avatar,
    role: record.role,
    subscription: record.subscription,
    verified: record.verified,
    totpEnabled: record.totpEnabled,
    mandatory2faRequired: record.mandatory2faRequired,
    createdAt: record.createdAt,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

export function issueTokenPair(record: StoredUserRecord): {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
} {
  const accessJti = crypto.randomBytes(16).toString('hex');
  const refreshJti = crypto.randomBytes(16).toString('hex');

  const accessToken = jwt.sign(
    {
      sub: record.id,
      email: record.email,
      role: record.role,
      subscription: record.subscription,
      type: 'access',
      jti: accessJti,
    } satisfies Omit<JwtAccessPayload, 'exp' | 'iat'>,
    getAccessSecret(),
    { expiresIn: ACCESS_TTL_SECONDS }
  );

  const refreshToken = jwt.sign(
    {
      sub: record.id,
      type: 'refresh',
      jti: refreshJti,
    } satisfies Omit<JwtRefreshPayload, 'exp' | 'iat'>,
    getRefreshSecret(),
    { expiresIn: REFRESH_TTL_SECONDS }
  );

  return {
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TTL_SECONDS,
  };
}

export function verifyAccessToken(token: string): JwtAccessPayload | null {
  try {
    const decoded = jwt.verify(token, getAccessSecret()) as JwtAccessPayload;
    if (decoded.type !== 'access') return null;
    if (revokedJtis.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): JwtRefreshPayload | null {
  try {
    const decoded = jwt.verify(token, getRefreshSecret()) as JwtRefreshPayload;
    if (decoded.type !== 'refresh') return null;
    if (revokedJtis.has(decoded.jti)) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function revokeToken(token: string | undefined): void {
  if (!token) return;
  const decoded = jwt.decode(token) as { jti?: string; exp?: number } | null;
  if (!decoded?.jti) return;
  const expMs = decoded.exp
    ? decoded.exp * 1000
    : Date.now() + REFRESH_TTL_SECONDS * 1000;
  revokedJtis.set(decoded.jti, expMs);
}

export function findUserById(userId: string): StoredUserRecord | null {
  return usersById.get(userId) ?? null;
}

export function findUserByEmail(email: string): StoredUserRecord | null {
  const id = userIdByEmail.get(normalizeEmail(email));
  return id ? usersById.get(id) ?? null : null;
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string;
  username: string;
  subscription: SubscriptionTier;
}): Promise<{
  user: ReturnType<typeof sanitizeUser>;
  verificationCodePreview: string;
}> {
  const email = normalizeEmail(input.email);
  if (userIdByEmail.has(email)) {
    throw new AuthError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await hashPassword(input.password);
  const id = `usr_${crypto.randomUUID()}`;
  const role: UserRole =
    input.subscription === 'free' ? 'user' : 'trader';

  const record: StoredUserRecord = {
    id,
    email,
    name: input.name.trim(),
    username: input.username.trim(),
    passwordHash,
    role,
    subscription: input.subscription,
    verified: false,
    totpEnabled: false,
    mandatory2faRequired: role !== 'user',
    createdAt: new Date().toISOString(),
  };

  usersById.set(id, record);
  userIdByEmail.set(email, id);

  const code = String(crypto.randomInt(100000, 999999));
  verifyCodesByEmail.set(email, {
    email,
    codeHash: sha256Hex(code),
    expiresAt: Date.now() + VERIFY_TTL_MS,
  });

  recordSecurityAudit({
    category: 'auth',
    action: 'USER_REGISTERED',
    actorId: id,
    severity: 'info',
    metadata: { role, subscription: input.subscription },
  });

  return {
    user: sanitizeUser(record),
    verificationCodePreview: code,
  };
}

export function verifyUserEmail(
  emailInput: string,
  code: string
): {
  user: ReturnType<typeof sanitizeUser>;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
} {
  const email = normalizeEmail(emailInput);
  const record = findUserByEmail(email);
  const entry = verifyCodesByEmail.get(email);

  if (!record || !entry) {
    throw new AuthError('Verification request not found or expired.', 400, 'VERIFY_NOT_FOUND');
  }
  if (entry.expiresAt <= Date.now()) {
    verifyCodesByEmail.delete(email);
    throw new AuthError('Verification code expired. Request a new account code.', 400, 'VERIFY_EXPIRED');
  }

  const expected = Buffer.from(entry.codeHash, 'utf8');
  const actual = Buffer.from(sha256Hex(code.trim()), 'utf8');
  if (
    expected.length !== actual.length ||
    !crypto.timingSafeEqual(expected, actual)
  ) {
    throw new AuthError('Invalid 6-digit verification code.', 400, 'VERIFY_INVALID');
  }

  verifyCodesByEmail.delete(email);
  record.verified = true;
  const tokens = issueTokenPair(record);

  recordSecurityAudit({
    category: 'auth',
    action: 'EMAIL_VERIFIED',
    actorId: record.id,
    severity: 'info',
  });

  return {
    user: sanitizeUser(record),
    ...tokens,
  };
}

export type AuthenticateResult =
  | {
      requires2FA: true;
      user: ReturnType<typeof sanitizeUser>;
    }
  | {
      requires2FA?: false;
      user: ReturnType<typeof sanitizeUser>;
      accessToken: string;
      refreshToken: string;
      expiresIn: number;
    };

export async function authenticateUser(
  emailInput: string,
  password: string,
  options?: { totpCode?: string; ip?: string }
): Promise<AuthenticateResult> {
  const email = normalizeEmail(emailInput);
  const clientIp = options?.ip ?? '127.0.0.1';

  const lockout = getAccountLockoutStatus(email);
  if (lockout.locked) {
    recordSecurityAudit({
      category: 'security',
      action: 'LOCKED_LOGIN_ATTEMPT',
      actorId: email,
      ip: clientIp,
      severity: 'warn',
      metadata: { retryAfterSeconds: lockout.retryAfterSeconds },
    });
    throw new AuthError(
      `Account temporarily locked due to 5 failed sign-in attempts. Try again in ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s).`,
      423,
      'ACCOUNT_LOCKED',
      lockout.retryAfterSeconds
    );
  }

  const record = findUserByEmail(email);
  if (!record || !record.passwordHash) {
    const failure = recordAuthFailure({
      email,
      ip: clientIp,
      reason: 'invalid_credentials',
    });
    if (failure.locked) {
      throw new AuthError(
        'Account locked for 15 minutes after 5 consecutive failed sign-in attempts.',
        423,
        'ACCOUNT_LOCKED',
        failure.retryAfterSeconds
      );
    }
    throw new AuthError(
      `Invalid email or password. ${failure.remainingAttempts} attempt(s) remaining before lockout.`,
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const valid = await verifyPassword(password, record.passwordHash);
  if (!valid) {
    const failure = recordAuthFailure({
      email,
      ip: clientIp,
      reason: 'invalid_password',
    });
    if (failure.locked) {
      throw new AuthError(
        'Account locked for 15 minutes after 5 consecutive failed sign-in attempts.',
        423,
        'ACCOUNT_LOCKED',
        failure.retryAfterSeconds
      );
    }
    throw new AuthError(
      `Invalid email or password. ${failure.remainingAttempts} attempt(s) remaining before lockout.`,
      401,
      'INVALID_CREDENTIALS'
    );
  }

  if (record.totpEnabled && record.totpSecretEncrypted) {
    const code = options?.totpCode?.trim();
    if (!code) {
      return {
        requires2FA: true,
        user: sanitizeUser(record),
      };
    }

    const secret = decryptSecret(record.totpSecretEncrypted);
    if (!secret || !verifyTotpCode(secret, code)) {
      const failure = recordAuthFailure({
        email,
        ip: clientIp,
        reason: 'invalid_totp',
      });
      if (failure.locked) {
        throw new AuthError(
          'Account locked for 15 minutes after 5 failed authentication attempts.',
          423,
          'ACCOUNT_LOCKED',
          failure.retryAfterSeconds
        );
      }
      throw new AuthError(
        `Invalid 6-digit authenticator code. ${failure.remainingAttempts} attempt(s) remaining.`,
        401,
        'INVALID_2FA_CODE'
      );
    }
  }

  clearAuthFailures(email);
  const tokens = issueTokenPair(record);

  recordSecurityAudit({
    category: 'auth',
    action: 'LOGIN_SUCCESS',
    actorId: record.id,
    ip: clientIp,
    severity: 'info',
    metadata: { totpUsed: record.totpEnabled },
  });

  return {
    requires2FA: false,
    user: sanitizeUser(record),
    ...tokens,
  };
}

export function setupUser2FA(userId: string): {
  secret: string;
  otpauthUri: string;
} {
  const record = findUserById(userId);
  if (!record) {
    throw new AuthError('User account not found.', 404, 'USER_NOT_FOUND');
  }

  const secret = generateTotpSecret();
  record.totpPendingSecretEncrypted = encryptSecret(secret);

  recordSecurityAudit({
    category: 'security',
    action: 'TOTP_SETUP_INITIATED',
    actorId: record.id,
    severity: 'info',
  });

  return {
    secret,
    otpauthUri: buildOtpAuthUri({
      secret,
      accountEmail: record.email,
      issuer: 'AurumDesk',
    }),
  };
}

export function enableUser2FA(
  userId: string,
  code: string
): ReturnType<typeof sanitizeUser> {
  const record = findUserById(userId);
  if (!record) {
    throw new AuthError('User account not found.', 404, 'USER_NOT_FOUND');
  }
  const secretBlob =
    record.totpPendingSecretEncrypted ?? record.totpSecretEncrypted;
  if (!secretBlob) {
    throw new AuthError(
      'Initiate 2FA setup first before verifying.',
      400,
      'TOTP_NOT_INITIALIZED'
    );
  }

  const secret = decryptSecret(secretBlob);
  if (!secret || !verifyTotpCode(secret, code)) {
    throw new AuthError('Invalid 6-digit authenticator code.', 400, 'INVALID_2FA_CODE');
  }

  record.totpSecretEncrypted = encryptSecret(secret);
  record.totpPendingSecretEncrypted = undefined;
  record.totpEnabled = true;

  recordSecurityAudit({
    category: 'security',
    action: 'TOTP_ENABLED',
    actorId: record.id,
    severity: 'info',
  });

  return sanitizeUser(record);
}

export function verifyUser2FACode(userId: string, code: string): boolean {
  const record = findUserById(userId);
  if (!record || !record.totpEnabled || !record.totpSecretEncrypted) {
    return false;
  }
  const secret = decryptSecret(record.totpSecretEncrypted);
  return Boolean(secret && verifyTotpCode(secret, code));
}

export function upsertOAuthUser(profile: {
  provider: 'google' | 'github';
  email: string;
  name: string;
  avatar?: string;
}): StoredUserRecord {
  const email = normalizeEmail(profile.email);
  const existing = findUserByEmail(email);
  if (existing) {
    existing.verified = true;
    existing.oauthProvider = profile.provider;
    if (profile.avatar && !existing.avatar) {
      existing.avatar = profile.avatar;
    }
    return existing;
  }

  const id = `usr_${crypto.randomUUID()}`;
  const username =
    email.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '') || `trader_${id.slice(4, 9)}`;

  const record: StoredUserRecord = {
    id,
    email,
    name: profile.name,
    username,
    passwordHash: '',
    role: 'trader',
    subscription: 'pro',
    verified: true,
    totpEnabled: false,
    mandatory2faRequired: true,
    avatar: profile.avatar,
    oauthProvider: profile.provider,
    createdAt: new Date().toISOString(),
  };

  usersById.set(id, record);
  userIdByEmail.set(email, id);
  return record;
}

export function rotateRefreshSession(refreshToken: string): {
  user: ReturnType<typeof sanitizeUser>;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
} | null {
  const payload = verifyRefreshToken(refreshToken);
  if (!payload) return null;
  const record = findUserById(payload.sub);
  if (!record) return null;

  revokeToken(refreshToken);
  const tokens = issueTokenPair(record);
  return {
    user: sanitizeUser(record),
    ...tokens,
  };
}

export function requestPasswordReset(emailInput: string): {
  resetTokenPreview?: string;
} {
  const email = normalizeEmail(emailInput);
  const record = findUserByEmail(email);
  if (!record) {
    return {};
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = sha256Hex(rawToken);
  resetTokensByHash.set(tokenHash, {
    userId: record.id,
    tokenHash,
    expiresAt: Date.now() + RESET_TTL_MS,
  });

  recordSecurityAudit({
    category: 'auth',
    action: 'PASSWORD_RESET_REQUESTED',
    actorId: record.id,
    severity: 'info',
  });

  return { resetTokenPreview: rawToken };
}

export async function resetPasswordWithToken(
  rawToken: string,
  newPassword: string
): Promise<void> {
  const tokenHash = sha256Hex(rawToken.trim());
  const entry = resetTokensByHash.get(tokenHash);
  if (!entry || entry.expiresAt <= Date.now()) {
    resetTokensByHash.delete(tokenHash);
    throw new AuthError('Password reset link is invalid or has expired.', 400, 'RESET_INVALID');
  }

  const record = findUserById(entry.userId);
  if (!record) {
    throw new AuthError('Account no longer exists.', 404, 'USER_NOT_FOUND');
  }

  resetTokensByHash.delete(tokenHash);
  record.passwordHash = await hashPassword(newPassword);
  record.verified = true;
  clearAuthFailures(record.email);

  recordSecurityAudit({
    category: 'auth',
    action: 'PASSWORD_RESET_COMPLETED',
    actorId: record.id,
    severity: 'info',
  });
}

export function hasClaimedAdmin(): boolean {
  for (const user of usersById.values()) {
    if (user.role === 'admin') return true;
  }
  return false;
}

export function isEnvAdminPasscodeConfigured(): boolean {
  return Boolean(process.env['ADMIN_PASSCODE']?.trim());
}

export async function bootstrapAdminAccount(input: {
  email: string;
  name: string;
  password: string;
  passcode?: string;
}): Promise<{
  user: ReturnType<typeof sanitizeUser>;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}> {
  const envPasscode = process.env['ADMIN_PASSCODE']?.trim();
  if (envPasscode) {
    const provided = input.passcode?.trim() || '';
    const a = Buffer.from(envPasscode, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      throw new AuthError('Invalid administrator setup passcode.', 403, 'ADMIN_PASSCODE_INVALID');
    }
  } else if (hasClaimedAdmin()) {
    throw new AuthError('Administrator account has already been claimed.', 403, 'ADMIN_ALREADY_CLAIMED');
  }

  const email = normalizeEmail(input.email);
  const existing = findUserByEmail(email);
  const passwordHash = await hashPassword(input.password);

  if (existing) {
    existing.role = 'admin';
    existing.subscription = 'elite';
    existing.verified = true;
    existing.mandatory2faRequired = true;
    existing.passwordHash = passwordHash;
    const tokens = issueTokenPair(existing);
    recordSecurityAudit({
      category: 'admin',
      action: 'ADMIN_CLAIMED',
      actorId: existing.id,
      severity: 'critical',
    });
    return { user: sanitizeUser(existing), ...tokens };
  }

  const id = `usr_${crypto.randomUUID()}`;
  const record: StoredUserRecord = {
    id,
    email,
    name: input.name.trim(),
    username: 'desk_admin',
    passwordHash,
    role: 'admin',
    subscription: 'elite',
    verified: true,
    totpEnabled: false,
    mandatory2faRequired: true,
    createdAt: new Date().toISOString(),
  };

  usersById.set(id, record);
  userIdByEmail.set(email, id);
  const tokens = issueTokenPair(record);

  recordSecurityAudit({
    category: 'admin',
    action: 'ADMIN_CLAIMED',
    actorId: record.id,
    severity: 'critical',
  });

  return { user: sanitizeUser(record), ...tokens };
}

export function updateUserAccount(
  userId: string,
  patch: {
    name?: string;
    subscription?: SubscriptionTier;
    avatar?: string;
  }
): ReturnType<typeof sanitizeUser> | null {
  const record = findUserById(userId);
  if (!record) return null;
  if (patch.name?.trim()) record.name = patch.name.trim();
  if (patch.subscription) record.subscription = patch.subscription;
  if (patch.avatar !== undefined) record.avatar = patch.avatar;
  return sanitizeUser(record);
}

export function deleteUserAccount(userId: string): boolean {
  const record = findUserById(userId);
  if (!record) return false;
  usersById.delete(userId);
  userIdByEmail.delete(normalizeEmail(record.email));
  verifyCodesByEmail.delete(normalizeEmail(record.email));
  deleteUserSecurityState(userId, record.email);

  recordSecurityAudit({
    category: 'compliance',
    action: 'GDPR_ACCOUNT_ERASED',
    actorId: `erased_${userId.slice(0, 8)}`,
    severity: 'info',
  });
  return true;
}

export function listAllUsers(): Array<ReturnType<typeof sanitizeUser>> {
  return Array.from(usersById.values()).map(sanitizeUser);
}

export function setUserRoleById(
  userId: string,
  role: UserRole
): ReturnType<typeof sanitizeUser> | null {
  const record = findUserById(userId);
  if (!record) return null;
  record.role = role;
  record.mandatory2faRequired = role === 'trader' || role === 'admin';
  recordSecurityAudit({
    category: 'admin',
    action: 'USER_ROLE_UPDATED',
    actorId: userId,
    severity: 'info',
    metadata: { role },
  });
  return sanitizeUser(record);
}
