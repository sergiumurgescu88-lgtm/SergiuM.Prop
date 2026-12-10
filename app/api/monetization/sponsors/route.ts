import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  listSponsorPartners,
  recordSponsorClick,
  registerSponsorWebinar,
} from '@/lib/sponsors';
import { isNextMutationOriginAllowed } from '@/lib/nextBillingContext';

export async function GET() {
  return NextResponse.json(listSponsorPartners());
}

export async function POST(request: NextRequest) {
  if (!isNextMutationOriginAllowed(request)) {
    return NextResponse.json({ error: 'Forbidden request origin.' }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  if (body?.action === 'webinar') {
    const schema = z.object({
      partnerId: z.string().min(2).max(60),
      email: z.string().email().max(120),
      name: z.string().min(2).max(80),
    });
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid name, email, and partner are required.' },
        { status: 400 }
      );
    }
    const result = registerSponsorWebinar(parsed.data);
    return NextResponse.json({ ...result, ...listSponsorPartners() }, { status: 201 });
  }

  const schema = z.object({ partnerId: z.string().min(2).max(60) });
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid partner ID.' }, { status: 400 });
  }
  const updated = recordSponsorClick(parsed.data.partnerId);
  if (!updated) {
    return NextResponse.json({ error: 'Partner not found.' }, { status: 404 });
  }
  return NextResponse.json({ partner: updated, ...listSponsorPartners() });
}
