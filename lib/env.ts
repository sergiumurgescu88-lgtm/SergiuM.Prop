/**
 * @fileoverview Type-safe environment validation and strict client/server separation.
 */

export class EnvironmentValidationError extends Error {
  public readonly missingKeys: string[];
  public readonly invalidKeys: string[];

  constructor(missingKeys: string[], invalidKeys: string[]) {
    const parts: string[] = [];
    if (missingKeys.length > 0) {
      parts.push(`Missing required variables: ${missingKeys.join(', ')}`);
    }
    if (invalidKeys.length > 0) {
      parts.push(`Invalid variable formats: ${invalidKeys.join(', ')}`);
    }
    super(
      `Environment configuration error — ${parts.join(' | ')}. Check your .env.local file against .env.local.example.`
    );
    this.name = 'EnvironmentValidationError';
    this.missingKeys = missingKeys;
    this.invalidKeys = invalidKeys;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export interface ClientEnv {
  NEXT_PUBLIC_API_URL: string;
  NEXT_PUBLIC_WS_URL: string;
  NEXT_PUBLIC_AUTH_URL: string;
  NEXT_PUBLIC_GA_ID: string;
  NEXT_PUBLIC_ENABLE_COPY_TRADING: boolean;
  NEXT_PUBLIC_ENABLE_AI_CHAT: boolean;
  NEXT_PUBLIC_ENABLE_LIVESTREAM: boolean;
}

export interface ServerEnv {
  NODE_ENV: 'development' | 'test' | 'production';
  AUTH_SECRET: string;
  FTMO_API_KEY: string;
  FTMO_API_SECRET: string;
  FTMO_ACCOUNT_ID: string;
  MARKET_DATA_API_KEY: string;
  OPENAI_API_KEY: string;
  AI_MODEL: string;
  YOUTUBE_API_KEY: string;
  YOUTUBE_STREAM_KEY: string;
  DATABASE_URL: string;
  GEMINI_API_KEY: string;
  APP_URL: string;
}

function readRawEnv(): Record<string, string | undefined> {
  if (typeof process !== 'undefined' && process.env) {
    return process.env;
  }
  return {};
}

function parseBoolean(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value === '') return defaultValue;
  const normalized = value.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no') {
    return false;
  }
  return defaultValue;
}

function isValidUrl(value: string, allowedProtocols: string[]): boolean {
  try {
    const parsed = new URL(value);
    return allowedProtocols.includes(parsed.protocol);
  } catch {
    return false;
  }
}

const CLIENT_DEFAULTS = {
  NEXT_PUBLIC_API_URL: 'https://api.trading-dashboard.com',
  NEXT_PUBLIC_WS_URL: 'wss://ws.trading-dashboard.com',
  NEXT_PUBLIC_AUTH_URL: 'https://auth.trading-dashboard.com',
  NEXT_PUBLIC_GA_ID: '',
} as const;

const REQUIRED_CLIENT_KEYS = [
  'NEXT_PUBLIC_API_URL',
  'NEXT_PUBLIC_WS_URL',
  'NEXT_PUBLIC_AUTH_URL',
] as const;

const REQUIRED_SERVER_KEYS = [
  'AUTH_SECRET',
  'FTMO_API_KEY',
  'FTMO_API_SECRET',
  'FTMO_ACCOUNT_ID',
  'MARKET_DATA_API_KEY',
  'DATABASE_URL',
] as const;

/**
 * Validates client and/or server environment variables.
 * Throws `EnvironmentValidationError` with clear diagnostics when strict validation fails.
 */
export function validateEnv(options?: {
  target?: 'client' | 'server' | 'all';
  strict?: boolean;
}): { valid: boolean; missing: string[]; invalid: string[] } {
  const raw = readRawEnv();
  const target = options?.target ?? (typeof window === 'undefined' ? 'all' : 'client');
  const strict = options?.strict ?? true;

  const missing: string[] = [];
  const invalid: string[] = [];

  if (target === 'client' || target === 'all') {
    for (const key of REQUIRED_CLIENT_KEYS) {
      const val = raw[key];
      if (!val || val.trim() === '') {
        missing.push(key);
      }
    }

    if (raw.NEXT_PUBLIC_API_URL && !isValidUrl(raw.NEXT_PUBLIC_API_URL, ['http:', 'https:'])) {
      invalid.push('NEXT_PUBLIC_API_URL (must be http/https URL)');
    }
    if (raw.NEXT_PUBLIC_WS_URL && !isValidUrl(raw.NEXT_PUBLIC_WS_URL, ['ws:', 'wss:'])) {
      invalid.push('NEXT_PUBLIC_WS_URL (must be ws/wss URL)');
    }
    if (raw.NEXT_PUBLIC_AUTH_URL && !isValidUrl(raw.NEXT_PUBLIC_AUTH_URL, ['http:', 'https:'])) {
      invalid.push('NEXT_PUBLIC_AUTH_URL (must be http/https URL)');
    }
  }

  if ((target === 'server' || target === 'all') && typeof window === 'undefined') {
    for (const key of REQUIRED_SERVER_KEYS) {
      const val = raw[key];
      if (!val || val.trim() === '') {
        missing.push(key);
      }
    }

    if (raw.AUTH_SECRET && raw.AUTH_SECRET.length < 16) {
      invalid.push('AUTH_SECRET (must be at least 16 characters)');
    }
    if (
      raw.DATABASE_URL &&
      !raw.DATABASE_URL.startsWith('postgresql://') &&
      !raw.DATABASE_URL.startsWith('postgres://')
    ) {
      invalid.push('DATABASE_URL (must begin with postgresql:// or postgres://)');
    }
  }

  if (strict && (missing.length > 0 || invalid.length > 0)) {
    throw new EnvironmentValidationError(missing, invalid);
  }

  return {
    valid: missing.length === 0 && invalid.length === 0,
    missing,
    invalid,
  };
}

/**
 * Browser-safe public client environment values.
 * Reads `NEXT_PUBLIC_*` variables with safe defaults for local development.
 */
export function getClientEnv(strict = false): ClientEnv {
  if (strict) {
    validateEnv({ target: 'client', strict: true });
  }

  const raw = readRawEnv();

  return {
    NEXT_PUBLIC_API_URL: raw.NEXT_PUBLIC_API_URL || CLIENT_DEFAULTS.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_WS_URL: raw.NEXT_PUBLIC_WS_URL || CLIENT_DEFAULTS.NEXT_PUBLIC_WS_URL,
    NEXT_PUBLIC_AUTH_URL: raw.NEXT_PUBLIC_AUTH_URL || CLIENT_DEFAULTS.NEXT_PUBLIC_AUTH_URL,
    NEXT_PUBLIC_GA_ID: raw.NEXT_PUBLIC_GA_ID || CLIENT_DEFAULTS.NEXT_PUBLIC_GA_ID,
    NEXT_PUBLIC_ENABLE_COPY_TRADING: parseBoolean(
      raw.NEXT_PUBLIC_ENABLE_COPY_TRADING,
      true
    ),
    NEXT_PUBLIC_ENABLE_AI_CHAT: parseBoolean(raw.NEXT_PUBLIC_ENABLE_AI_CHAT, true),
    NEXT_PUBLIC_ENABLE_LIVESTREAM: parseBoolean(
      raw.NEXT_PUBLIC_ENABLE_LIVESTREAM,
      true
    ),
  };
}

export const clientEnv: ClientEnv = getClientEnv(false);

/**
 * Server-only environment accessor.
 * Throws immediately if accidentally imported or executed in a browser context.
 */
export function getServerEnv(strict = true): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error(
      'Security Violation: getServerEnv() cannot be called in browser code. Use clientEnv for NEXT_PUBLIC_* variables.'
    );
  }

  if (strict) {
    validateEnv({ target: 'server', strict: true });
  }

  const raw = readRawEnv();
  const nodeEnv =
    raw.NODE_ENV === 'production' || raw.NODE_ENV === 'test'
      ? raw.NODE_ENV
      : 'development';

  return {
    NODE_ENV: nodeEnv,
    AUTH_SECRET: raw.AUTH_SECRET || '',
    FTMO_API_KEY: raw.FTMO_API_KEY || '',
    FTMO_API_SECRET: raw.FTMO_API_SECRET || '',
    FTMO_ACCOUNT_ID: raw.FTMO_ACCOUNT_ID || '',
    MARKET_DATA_API_KEY: raw.MARKET_DATA_API_KEY || '',
    OPENAI_API_KEY: raw.OPENAI_API_KEY || '',
    AI_MODEL: raw.AI_MODEL || 'gpt-4-turbo',
    YOUTUBE_API_KEY: raw.YOUTUBE_API_KEY || '',
    YOUTUBE_STREAM_KEY: raw.YOUTUBE_STREAM_KEY || '',
    DATABASE_URL: raw.DATABASE_URL || '',
    GEMINI_API_KEY: raw.GEMINI_API_KEY || '',
    APP_URL: raw.APP_URL || '',
  };
}

// Enforce strict startup validation automatically in Node production runtime
// unless explicitly bypassed during Docker image build steps.
if (
  typeof window === 'undefined' &&
  typeof process !== 'undefined' &&
  process.env?.NODE_ENV === 'production' &&
  process.env?.SKIP_ENV_VALIDATION !== 'true' &&
  process.env?.NEXT_PHASE !== 'phase-production-build'
) {
  validateEnv({ target: 'all', strict: true });
}
