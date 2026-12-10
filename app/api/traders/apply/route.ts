import { NextRequest, NextResponse } from 'next/server';
import {
  ACCESS_TOKEN_COOKIE,
  findUserById,
  verifyAccessToken,
} from '@/lib/authServer';
import {
  listTraderApplications,
  reviewTraderApplication,
  submitTraderApplication,
} from '@/lib/copyTrading';
import {
  reviewApplicationSchema,
  traderApplicationSchema,
} from '@/lib/copyTradingValidation';
import {
  isNextMutationOriginAllowed,
  resolveNextBillingSubject,
} from '@/lib/nextBillingContext';
import { hasPermission } from '@/lib/rbac';

export async function GET() {
  return NextResponse.json({ applications: listTraderApplications() });
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = traderApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Complete all trader application steps and accept the agreement.',
      },
      { status: 400 }
    );
  }

  const subject = resolveNextBillingSubject(request);
  const application = submitTraderApplication(subject.userId, parsed.data);
  return NextResponse.json(
    { application, applications: listTraderApplications() },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }

  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : undefined;
  const cookieToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const token = bearerToken || cookieToken;
  const payload = token ? verifyAccessToken(token) : null;
  const authUser = payload ? findUserById(payload.sub) : null;

  if (!authUser || !hasPermission(authUser.role, 'users:manage')) {
    return NextResponse.json(
      {
        error:
          'Administrator role required to approve or reject trader applications.',
      },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewApplicationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid review payload.' }, { status: 400 });
  }

  try {
    const application = reviewTraderApplication(parsed.data);
    return NextResponse.json({
      application,
      applications: listTraderApplications(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Application not found.' },
      { status: 404 }
    );
  }
}
