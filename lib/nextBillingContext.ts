import type { NextRequest } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  findUserById,
  verifyAccessToken,
} from '@/lib/authServer';
import { isAllowedRequestOrigin } from '@/lib/oauth';

export function resolveNextBillingSubject(request: NextRequest): {
  userId: string;
  email: string;
  name: string;
  isAuthenticated: boolean;
} {
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const token = bearerToken || cookieToken;

  if (token) {
    const payload = verifyAccessToken(token);
    if (payload) {
      const user = findUserById(payload.sub);
      if (user) {
        return {
          userId: user.id,
          email: user.email,
          name: user.name,
          isAuthenticated: true,
        };
      }
    }
  }

  return {
    userId: 'preview_trader',
    email: 'dumdumkebab@gmail.com',
    name: 'Sergiu Murgescu',
    isAuthenticated: false,
  };
}

export function isNextMutationOriginAllowed(request: NextRequest): boolean {
  const origin = request.headers.get('origin') ?? undefined;
  const host =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    undefined;

  if (!origin) {
    return request.headers.get('x-requested-with') === 'PropPayoutsClient';
  }
  return isAllowedRequestOrigin(origin, host);
}
