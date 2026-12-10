import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { subscribeToScheduleSlot } from '@/lib/livestreamStore';

const reminderSchema = z.object({
  slotId: z.string().min(1).max(80),
  email: z.string().email().max(120),
  timezone: z.string().min(1).max(80).default('UTC'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = reminderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Valid email address and session slot are required.' },
        { status: 400 }
      );
    }

    const result = subscribeToScheduleSlot(parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { error: 'Scheduled session slot not found.' },
        { status: 404 }
      );
    }
    return NextResponse.json(result.state, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: 'Unable to save schedule reminder.' },
      { status: 500 }
    );
  }
}
