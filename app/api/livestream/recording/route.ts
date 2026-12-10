import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { manageRecordingSession } from '@/lib/livestreamStore';

const recordingSchema = z.object({
  action: z.enum([
    'start',
    'stop',
    'add_chapter',
    'detect_highlights',
    'mark_local_file',
  ]),
  chapterLabel: z.string().max(100).optional(),
  fileName: z.string().max(120).optional(),
  durationSec: z.number().nonnegative().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = recordingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid recording action.' },
        { status: 400 }
      );
    }
    return NextResponse.json(manageRecordingSession(parsed.data));
  } catch {
    return NextResponse.json(
      { error: 'Unable to update recording state.' },
      { status: 500 }
    );
  }
}
