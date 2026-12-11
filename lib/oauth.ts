import crypto from 'node:crypto';

export type OAuthProvider = 'google' | 'github';
export type OAuthPurpose = 'login' | 'youtube';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  provider: OAuthProvider;
  purpose: OAuthPurpose;
  nonceHash: string;
  expiresAt: number;
}

interface SessionEntry {
  provider: OAuthProvider;
  accessToken: string;
  userId: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export const YOUTUBE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/youtube',
  'https://www.googleapis.com/auth/youtube.force-ssl',
  'https://www.googleapis.com/auth/youtube.upload',
].join(' ');

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(
  originHeader: string | undefined,
  hostHeader?: string | undefined
): boolean {
  if (!originHeader) return false;
  if (originHeader === getExpectedOrigin()) return true;
  if (hostHeader) {
    try {
      const originHost = new URL(originHeader).host;
      if (originHost === hostHeader) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(
  provider: OAuthProvider,
  purpose: OAuthPurpose = 'login'
): {
  state: string;
  nonce: string;
} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    provider,
    purpose,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; provider?: OAuthProvider; purpose?: OAuthPurpose } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);

  return match
    ? { valid: true, provider: entry.provider, purpose: entry.purpose }
    : { valid: false };
}

export function buildProviderAuthorizeUrl(
  provider: OAuthProvider,
  state: string,
  purpose: OAuthPurpose = 'login'
): { url: string | null; missingEnv?: string } {
  const redirectUri = getRedirectUri('/auth/callback');

  if (provider === 'google') {
    const clientId = process.env['GOOGLE_CLIENT_ID'];
    if (!clientId) {
      return { url: null, missingEnv: 'GOOGLE_CLIENT_ID' };
    }
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: purpose === 'youtube' ? YOUTUBE_OAUTH_SCOPES : 'openid email profile',
      access_type: 'offline',
      include_granted_scopes: 'true',
      prompt: purpose === 'youtube' ? 'consent' : 'select_account',
      state,
    });
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` };
  }

  const clientId = process.env['GITHUB_CLIENT_ID'];
  if (!clientId) {
    return { url: null, missingEnv: 'GITHUB_CLIENT_ID' };
  }
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'read:user user:email',
    state,
  });
  return { url: `https://github.com/login/oauth/authorize?${params.toString()}` };
}

export interface OAuthUserProfile {
  provider: OAuthProvider;
  providerId: string;
  email: string;
  name: string;
  avatar?: string;
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
  scope?: string;
}

export async function exchangeOAuthCode(
  provider: OAuthProvider,
  code: string
): Promise<OAuthUserProfile> {
  const redirectUri = getRedirectUri('/auth/callback');

  if (provider === 'google') {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GOOGLE_CLIENT_ID'] || '',
        client_secret: process.env['GOOGLE_CLIENT_SECRET'] || '',
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      scope?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description || tokenData.error || 'Google token exchange failed'
      );
    }

    const profileResp = await fetch(
      'https://www.googleapis.com/oauth2/v3/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );
    const profile = (await profileResp.json()) as {
      sub?: string;
      email?: string;
      name?: string;
      picture?: string;
    };

    if (!profileResp.ok || !profile.email) {
      throw new Error('Failed to load Google user profile');
    }

    return {
      provider: 'google',
      providerId: profile.sub || profile.email,
      email: profile.email,
      name: profile.name || profile.email.split('@')[0] || 'Sergiu Murgescu',
      avatar: profile.picture,
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      scope: tokenData.scope,
    };
  }

  // GitHub OAuth token + user exchange
  const tokenResp = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      client_id: process.env['GITHUB_CLIENT_ID'] || '',
      client_secret: process.env['GITHUB_CLIENT_SECRET'] || '',
      code,
      redirect_uri: redirectUri,
    }),
  });

  const tokenData = (await tokenResp.json()) as {
    access_token?: string;
    error?: string;
    error_description?: string;
  };

  if (!tokenResp.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || tokenData.error || 'GitHub token exchange failed'
    );
  }

  const ghHeaders = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'PropPayouts Dashboard-Trading-App',
  };

  const userResp = await fetch('https://api.github.com/user', {
    headers: ghHeaders,
  });
  const ghUser = (await userResp.json()) as {
    id?: number;
    login?: string;
    name?: string;
    email?: string | null;
    avatar_url?: string;
  };

  if (!userResp.ok || !ghUser.id) {
    throw new Error('Failed to load GitHub profile');
  }

  let email = ghUser.email;
  if (!email) {
    const emailResp = await fetch('https://api.github.com/user/emails', {
      headers: ghHeaders,
    });
    if (emailResp.ok) {
      const emails = (await emailResp.json()) as Array<{
        email: string;
        primary: boolean;
        verified: boolean;
      }>;
      const primary = emails.find((e) => e.primary) || emails[0];
      email = primary?.email || `${ghUser.login || ghUser.id}@users.noreply.github.com`;
    } else {
      email = `${ghUser.login || ghUser.id}@users.noreply.github.com`;
    }
  }

  return {
    provider: 'github',
    providerId: String(ghUser.id),
    email,
    name: ghUser.name || ghUser.login || 'GitHub Trader',
    avatar: ghUser.avatar_url,
    accessToken: tokenData.access_token,
  };
}

export function saveSessionToken(
  sessionId: string,
  accessToken: string,
  provider: OAuthProvider,
  userId: string
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    provider,
    accessToken,
    userId,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getSessionEntry(
  sessionId: string | undefined
): SessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function getSessionToken(sessionId: string | undefined): string | null {
  return getSessionEntry(sessionId)?.accessToken ?? null;
}

export function deleteSessionToken(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  success: boolean,
  errorMessage?: string,
  purpose: OAuthPurpose = 'login'
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', purpose }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed', purpose };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. This window will close automatically.'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>OAuth Callback</title></head>
  <body>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
