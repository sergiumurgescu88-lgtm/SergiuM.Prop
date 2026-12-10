import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  rotateRefreshSession,
} from '@/lib/authServer';
import { isAllowedRequestOrigin } from '@/lib/oauth';

const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin') ?? undefined;
  const host =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    undefined;

  if (origin && !isAllowedRequestOrigin(origin, host)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!refreshToken) {
    return NextResponse.json(
      { error: 'No active refresh session.' },
      { status: 401 }
    );
  }

  const rotated = rotateRefreshSession(refreshToken);
  if (!rotated) {
    const expired = NextResponse.json(
      { error: 'Refresh token expired or revoked.' },
      { status: 401 }
    );
    expired.cookies.set(ACCESS_TOKEN_COOKIE, '', { ...COOKIE_OPTS, maxAge: 0 });
    expired.cookies.set(REFRESH_TOKEN_COOKIE, '', { ...COOKIE_OPTS, maxAge: 0 });
    return expired;
  }

  const response = NextResponse.json({
    user: rotated.user,
    token: rotated.accessToken,
    expiresIn: rotated.expiresIn,
  });
  response.cookies.set(ACCESS_TOKEN_COOKIE, rotated.accessToken, {
    ...COOKIE_OPTS,
    maxAge: 15 * 60,
  });
  response.cookies.set(REFRESH_TOKEN_COOKIE, rotated.refreshToken, {
    ...COOKIE_OPTS,
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
