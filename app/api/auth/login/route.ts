import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  authenticateUser,
} from '@/lib/authServer';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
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

    const result = await authenticateUser(parsed.data.email, parsed.data.password);
    const response = NextResponse.json({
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
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Authentication failed.' },
      { status: 401 }
    );
  }
}
