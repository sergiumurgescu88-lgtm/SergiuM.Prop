import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  ACCESS_TOKEN_COOKIE,
  findUserById,
  listAllUsers,
  setUserRoleById,
  verifyAccessToken,
} from '@/lib/authServer';
import { isAllowedRequestOrigin } from '@/lib/oauth';
import { hasPermission } from '@/lib/rbac';

function resolveRequestUser(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const token = bearerToken || cookieToken;
  if (!token) return null;
  const payload = verifyAccessToken(token);
  if (!payload) return null;
  return findUserById(payload.sub);
}

export async function GET(request: NextRequest) {
  const user = resolveRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }
  if (!hasPermission(user.role, 'users:manage')) {
    return NextResponse.json(
      { error: 'Administrator role required.' },
      { status: 403 }
    );
  }
  return NextResponse.json({ users: listAllUsers() });
}

export async function PATCH(request: NextRequest) {
  const origin = request.headers.get('origin') ?? undefined;
  const host =
    request.headers.get('x-forwarded-host') ??
    request.headers.get('host') ??
    undefined;

  if (origin && !isAllowedRequestOrigin(origin, host)) {
    return NextResponse.json({ error: 'Forbidden origin' }, { status: 403 });
  }

  const user = resolveRequestUser(request);
  if (!user) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }
  if (!hasPermission(user.role, 'users:manage')) {
    return NextResponse.json(
      { error: 'Administrator role required.' },
      { status: 403 }
    );
  }

  const body = await request.json();
  const schema = z.object({
    userId: z.string().min(1),
    role: z.enum(['user', 'trader', 'admin']),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Valid userId and role are required.' },
      { status: 400 }
    );
  }

  const updated = setUserRoleById(parsed.data.userId, parsed.data.role);
  if (!updated) {
    return NextResponse.json(
      { error: 'Target user not found.' },
      { status: 404 }
    );
  }

  return NextResponse.json({ user: updated });
}
