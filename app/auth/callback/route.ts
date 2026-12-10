import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  issueTokenPair,
  upsertOAuthUser,
} from '@/lib/authServer';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  exchangeOAuthCode,
  renderOAuthCallbackHtml,
  saveSessionToken,
} from '@/lib/oauth';

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get('code') ?? undefined;
  const state = request.nextUrl.searchParams.get('state') ?? undefined;
  const error = request.nextUrl.searchParams.get('error') ?? undefined;
  const stateNonce = request.cookies.get(STATE_COOKIE_NAME)?.value;

  const clearStateCookie = (resp: NextResponse) => {
    resp.cookies.set(STATE_COOKIE_NAME, '', {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/auth/callback',
      maxAge: 0,
    });
    return resp;
  };

  const stateResult = consumeOAuthState(state, stateNonce);
  if (error || !code || !stateResult.valid || !stateResult.provider) {
    return clearStateCookie(
      new NextResponse(
        renderOAuthCallbackHtml(false, error || 'Invalid OAuth state'),
        {
          status: 400,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      )
    );
  }

  try {
    const profile = await exchangeOAuthCode(stateResult.provider, code);
    const userRecord = upsertOAuthUser({
      provider: profile.provider,
      email: profile.email,
      name: profile.name,
      avatar: profile.avatar,
    });

    const oauthSessionId = crypto.randomBytes(32).toString('hex');
    saveSessionToken(
      oauthSessionId,
      profile.accessToken,
      profile.provider,
      userRecord.id
    );

    const tokens = issueTokenPair(userRecord);

    const response = new NextResponse(renderOAuthCallbackHtml(true), {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
    response.cookies.set(SESSION_COOKIE_NAME, oauthSessionId, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    response.cookies.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 15 * 60,
    });
    response.cookies.set(REFRESH_TOKEN_COOKIE, tokens.refreshToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'none',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return clearStateCookie(response);
  } catch (err) {
    console.error('OAuth callback error:', err);
    return clearStateCookie(
      new NextResponse(
        renderOAuthCallbackHtml(false, 'OAuth token exchange failed'),
        {
          status: 500,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      )
    );
  }
}
