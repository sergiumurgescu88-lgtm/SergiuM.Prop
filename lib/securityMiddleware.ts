import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { sanitizeInputValue } from '@/lib/cryptoVault';
import { getExpectedOrigin, isAllowedRequestOrigin } from '@/lib/oauth';
import {
  checkApiIpRateLimit,
  checkApiUserRateLimit,
  checkAuthRateLimit,
  normalizeClientIp,
  recordSecurityAudit,
} from '@/lib/securityStore';

export const CSRF_COOKIE_NAME = 'aurum_csrf_token';

export function getAllowedOrigins(): Set<string> {
  const allowed = new Set<string>([
    getExpectedOrigin(),
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);

  const rawEnv = process.env['ALLOWED_ORIGINS']?.trim();
  if (rawEnv) {
    for (const part of rawEnv.split(',')) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      try {
        allowed.add(new URL(trimmed).origin);
      } catch {
        // Ignore malformed origin entry
      }
    }
  }
  return allowed;
}

export function getClientIpFromRequest(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  const raw =
    typeof fwd === 'string'
      ? fwd
      : Array.isArray(fwd)
      ? fwd[0]
      : req.ip || req.socket?.remoteAddress;
  return normalizeClientIp(raw);
}

export function isTrustedCorsOrigin(
  origin: string | undefined,
  req: Request
): boolean {
  if (!origin) return true;
  if (getAllowedOrigins().has(origin)) return true;

  const fwdHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host']
      : undefined) || req.headers.host;

  return isAllowedRequestOrigin(origin, fwdHost);
}

export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader(
    'Strict-Transport-Security',
    'max-age=31536000; includeSubDomains; preload'
  );
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(self)'
  );
  res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' ws: wss: https:",
      "frame-ancestors 'self' https://aistudio.google.com https://*.usercontent.goog https://*.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );
  next();
}

export function corsAllowlistMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const origin = req.headers.origin;
  if (!origin) {
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
    return;
  }

  if (!isTrustedCorsOrigin(origin, req)) {
    recordSecurityAudit({
      category: 'security',
      action: 'CORS_ORIGIN_BLOCKED',
      actorId: 'anonymous',
      ip: getClientIpFromRequest(req),
      severity: 'warn',
      metadata: { origin, path: req.originalUrl },
    });
    if (req.path.startsWith('/api')) {
      res.status(403).json({
        error: 'Origin not permitted by CORS allowlist.',
      });
      return;
    }
    res.status(403).end();
    return;
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, PUT, PATCH, DELETE, OPTIONS'
  );
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-CSRF-Token, X-Requested-With, X-Client-Platform, X-Request-ID'
  );

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
}

export function apiVersionRewriteMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (req.url.startsWith('/api/v1/') || req.url === '/api/v1') {
    req.url = req.url.replace(/^\/api\/v1(?=\/|$|\?)/, '/api');
    res.setHeader('X-API-Version', 'v1');
  } else if (req.url.startsWith('/api/')) {
    res.setHeader('X-API-Version', 'v1');
  }
  next();
}

export function csrfCookieEmitterMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const existing = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  if (!existing && (req.method === 'GET' || req.path.startsWith('/api/'))) {
    const token = crypto.randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      secure: true,
      sameSite: 'none',
      partitioned: true,
      path: '/',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }
  next();
}

export function sanitizeRequestMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.path === '/api/webhooks/stripe') {
    next();
    return;
  }
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeInputValue(req.body);
  }
  next();
}

export function apiRateLimitMiddleware(
  resolveUserId: (req: Request) => string | null
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.path.startsWith('/api/')) {
      next();
      return;
    }

    const ip = getClientIpFromRequest(req);
    const ipResult = checkApiIpRateLimit(ip);
    res.setHeader('X-RateLimit-Limit', String(ipResult.limit));
    res.setHeader('X-RateLimit-Remaining', String(ipResult.remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(ipResult.resetAt / 1000)));

    if (!ipResult.allowed) {
      res.setHeader('Retry-After', String(ipResult.retryAfterSeconds));
      recordSecurityAudit({
        category: 'security',
        action: 'API_IP_RATE_LIMIT_EXCEEDED',
        actorId: 'anonymous',
        ip,
        severity: 'warn',
        metadata: { path: req.originalUrl, limit: ipResult.limit },
      });
      res.status(429).json({
        error: 'Too many API requests from this IP. Slow down and retry shortly.',
        retryAfterSeconds: ipResult.retryAfterSeconds,
      });
      return;
    }

    const userId = resolveUserId(req);
    if (userId) {
      const userResult = checkApiUserRateLimit(userId);
      res.setHeader('X-RateLimit-User-Limit', String(userResult.limit));
      res.setHeader('X-RateLimit-User-Remaining', String(userResult.remaining));

      if (!userResult.allowed) {
        res.setHeader('Retry-After', String(userResult.retryAfterSeconds));
        recordSecurityAudit({
          category: 'security',
          action: 'API_USER_RATE_LIMIT_EXCEEDED',
          actorId: userId,
          ip,
          severity: 'warn',
          metadata: { path: req.originalUrl, limit: userResult.limit },
        });
        res.status(429).json({
          error: 'Hourly user API quota exceeded (1,000 requests/hour).',
          retryAfterSeconds: userResult.retryAfterSeconds,
        });
        return;
      }
    }

    next();
  };
}

export function authRateLimitMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const ip = getClientIpFromRequest(req);
  const result = checkAuthRateLimit(ip);
  res.setHeader('X-Auth-RateLimit-Limit', String(result.limit));
  res.setHeader('X-Auth-RateLimit-Remaining', String(result.remaining));

  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    recordSecurityAudit({
      category: 'security',
      action: 'AUTH_RATE_LIMIT_EXCEEDED',
      actorId: 'anonymous',
      ip,
      severity: 'critical',
      metadata: { path: req.originalUrl },
    });
    res.status(429).json({
      error: 'Too many authentication attempts from this IP. Try again later.',
      retryAfterSeconds: result.retryAfterSeconds,
    });
    return;
  }

  next();
}
