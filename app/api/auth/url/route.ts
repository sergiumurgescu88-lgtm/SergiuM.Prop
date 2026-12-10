import { NextRequest, NextResponse } from 'next/server';
import {
  STATE_COOKIE_NAME,
  buildProviderAuthorizeUrl,
  createOAuthState,
  type OAuthProvider,
} from '@/lib/oauth';

export async function GET(request: NextRequest) {
  const rawProvider = request.nextUrl.searchParams.get('provider');
  const provider: OAuthProvider =
    rawProvider === 'google' ? 'google' : 'github';

  const { state, nonce } = createOAuthState(provider);
  const { url, missingEnv } = buildProviderAuthorizeUrl(provider, state);

  if (!url) {
    return NextResponse.json(
      { error: `${missingEnv} is not configured in Settings > Secrets.` },
      { status: 500 }
    );
  }

  const response = NextResponse.json({ url });
  response.cookies.set(STATE_COOKIE_NAME, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/auth/callback',
    maxAge: 600,
  });
  return response;
}
