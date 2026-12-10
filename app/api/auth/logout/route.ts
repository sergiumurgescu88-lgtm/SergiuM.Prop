import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  revokeToken,
} from '@/lib/authServer';
import {
  SESSION_COOKIE_NAME,
  deleteSessionToken,
  isAllowedRequestOrigin,
} from '@/lib/oauth';

const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
  maxAge: 0,
};

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin') ?? undefined;
  const host =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    undefined;

  if (!isAllowedRequestOrigin(origin, host)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;
  const oauthSid = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  revokeToken(accessToken);
  revokeToken(refreshToken);
  deleteSessionToken(oauthSid);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(ACCESS_TOKEN_COOKIE, '', COOKIE_OPTS);
  response.cookies.set(REFRESH_TOKEN_COOKIE, '', COOKIE_OPTS);
  response.cookies.set(SESSION_COOKIE_NAME, '', COOKIE_OPTS);
  return response;
}
