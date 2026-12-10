import { NextResponse } from 'next/server';
import { getYouTubeConnectionStatus } from '@/lib/youtube';

export async function GET() {
  return NextResponse.json(getYouTubeConnectionStatus());
}
