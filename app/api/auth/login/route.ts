import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ACCESS_TOKEN_COOKIE,
  AuthError,
  REFRESH_TOKEN_COOKIE,
  authenticateUser,
} from '@/lib/authServer';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  totpCode: z.string().max(12).optional(),
});

const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Please provide a valid email and password.' },
        { status: 400 }
      );
    }

    const result = await authenticateUser(parsed.data.email, parsed.data.password, {
      totpCode: parsed.data.totpCode,
      ip: request.headers.get('x-forwarded-for') ?? '127.0.0.1',
    });

    if (result.requires2FA) {
      return NextResponse.json({
        requires2FA: true,
        user: result.user,
      });
    }

    const response = NextResponse.json({
      requires2FA: false,
      user: result.user,
      token: result.accessToken,
      expiresIn: result.expiresIn,
    });

    response.cookies.set(ACCESS_TOKEN_COOKIE, result.accessToken, {
      ...COOKIE_OPTS,
      maxAge: 15 * 60,
    });
    response.cookies.set(REFRESH_TOKEN_COOKIE, result.refreshToken, {
      ...COOKIE_OPTS,
      maxAge: 7 * 24 * 60 * 60,
    });
    return response;
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Authentication failed.' },
      { status: 401 }
    );
  }
}
