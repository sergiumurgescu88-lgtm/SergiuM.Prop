import { NextRequest, NextResponse } from 'next/server';
import { handleStripeWebhookEvent } from '@/lib/stripe';

export async function POST(request: NextRequest) {
  try {
    const rawBody = Buffer.from(await request.arrayBuffer());
    const signature = request.headers.get('stripe-signature') ?? undefined;
    const result = await handleStripeWebhookEvent(rawBody, signature);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Webhook signature verification failed.',
      },
      { status: 400 }
    );
  }
}
