import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { SubscriptionTier, User, UserRole } from '@/types';

export const ACCESS_TOKEN_COOKIE = 'aurum_access_token';
export const REFRESH_TOKEN_COOKIE = 'aurum_refresh_token';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const VERIFY_TTL_MS = 15 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;

export interface StoredUserRecord {
  id: string;
  email: string;
  name: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  subscription: SubscriptionTier;
  verified: boolean;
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
    createdAt: record.createdAt,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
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
  const expMs = decoded.exp ? decoded.exp * 1000 : Date.now() + REFRESH_TTL_SECONDS * 1000;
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
    throw new Error('An account with this email already exists.');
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
    throw new Error('Verification request not found or expired.');
  }
  if (entry.expiresAt <= Date.now()) {
    verifyCodesByEmail.delete(email);
    throw new Error('Verification code expired. Request a new account code.');
  }

  const expected = Buffer.from(entry.codeHash, 'utf8');
  const actual = Buffer.from(sha256Hex(code.trim()), 'utf8');
  if (
    expected.length !== actual.length ||
    !crypto.timingSafeEqual(expected, actual)
  ) {
    throw new Error('Invalid 6-digit verification code.');
  }

  verifyCodesByEmail.delete(email);
  record.verified = true;
  const tokens = issueTokenPair(record);
  return {
    user: sanitizeUser(record),
    ...tokens,
  };
}

export async function authenticateUser(
  emailInput: string,
  password: string
): Promise<{
  user: ReturnType<typeof sanitizeUser>;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}> {
  const email = normalizeEmail(emailInput);
  const record = findUserByEmail(email);
  if (!record || !record.passwordHash) {
    throw new Error('Invalid email or password.');
  }

  const valid = await verifyPassword(password, record.passwordHash);
  if (!valid) {
    throw new Error('Invalid email or password.');
  }

  const tokens = issueTokenPair(record);
  return {
    user: sanitizeUser(record),
    ...tokens,
  };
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
    throw new Error('Password reset link is invalid or has expired.');
  }

  const record = findUserById(entry.userId);
  if (!record) {
    throw new Error('Account no longer exists.');
  }

  resetTokensByHash.delete(tokenHash);
  record.passwordHash = await hashPassword(newPassword);
  record.verified = true;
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
      throw new Error('Invalid administrator setup passcode.');
    }
  } else if (hasClaimedAdmin()) {
    throw new Error('Administrator account has already been claimed.');
  }

  const email = normalizeEmail(input.email);
  const existing = findUserByEmail(email);
  const passwordHash = await hashPassword(input.password);

  if (existing) {
    existing.role = 'admin';
    existing.subscription = 'elite';
    existing.verified = true;
    existing.passwordHash = passwordHash;
    const tokens = issueTokenPair(existing);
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
    createdAt: new Date().toISOString(),
  };

  usersById.set(id, record);
  userIdByEmail.set(email, id);
  const tokens = issueTokenPair(record);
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
  return sanitizeUser(record);
}
