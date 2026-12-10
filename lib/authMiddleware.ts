import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  findUserById,
  rotateRefreshSession,
  verifyAccessToken,
} from '@/lib/authServer';
import { hasPermission, hasRole, type Permission } from '@/lib/rbac';
import type { UserRole } from '@/types';

export interface AuthGuardOptions {
  requiredRole?: UserRole;
  requiredPermission?: Permission;
}

const COOKIE_OPTS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

/**
 * Next.js server-side middleware / route protection handler.
 * Validates JWT cookies, refreshes expired access tokens when a valid refresh
 * token cookie is present, enforces role/permission rules, and redirects or returns 401/403.
 */
export async function authMiddleware(
  request: NextRequest,
  options: AuthGuardOptions = {}
): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  const isApiRoute = pathname.startsWith('/api/');
  const isAdminRoute = pathname.startsWith('/admin');
  const isDashboardRoute = pathname.startsWith('/dashboard');

  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const accessCookie = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshCookie = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  const token = bearerToken || accessCookie;
  let user = null;
  let refreshedPair: { accessToken: string; refreshToken: string } | null = null;

  if (token) {
    const payload = verifyAccessToken(token);
    if (payload) {
      user = findUserById(payload.sub);
    }
  }

  if (!user && refreshCookie) {
    const rotated = rotateRefreshSession(refreshCookie);
    if (rotated) {
      user = findUserById(rotated.user.id);
      refreshedPair = {
        accessToken: rotated.accessToken,
        refreshToken: rotated.refreshToken,
      };
    }
  }

  const requiresAuth =
    isDashboardRoute ||
    isAdminRoute ||
    (isApiRoute && !pathname.startsWith('/api/auth/'));

  if (requiresAuth && !user) {
    if (isApiRoute) {
      return NextResponse.json(
        { error: 'Unauthorized: valid authentication token required.' },
        { status: 401 }
      );
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user) {
    const neededRole = options.requiredRole ?? (isAdminRoute ? 'admin' : undefined);
    if (neededRole && !hasRole(user.role, neededRole)) {
      if (isApiRoute) {
        return NextResponse.json(
          { error: 'Forbidden: insufficient role privileges.' },
          { status: 403 }
        );
      }
      const fallbackUrl = request.nextUrl.clone();
      fallbackUrl.pathname = '/dashboard';
      return NextResponse.redirect(fallbackUrl);
    }

    if (
      options.requiredPermission &&
      !hasPermission(user.role, options.requiredPermission)
    ) {
      return NextResponse.json(
        { error: `Forbidden: missing permission ${options.requiredPermission}.` },
        { status: 403 }
      );
    }
  }

  const response = NextResponse.next();
  if (refreshedPair) {
    response.cookies.set(ACCESS_TOKEN_COOKIE, refreshedPair.accessToken, {
      ...COOKIE_OPTS,
      maxAge: 15 * 60,
    });
    response.cookies.set(REFRESH_TOKEN_COOKIE, refreshedPair.refreshToken, {
      ...COOKIE_OPTS,
      maxAge: 7 * 24 * 60 * 60,
    });
  }
  return response;
}
