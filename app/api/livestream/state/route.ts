import { NextResponse } from 'next/server';
import { getLivestreamState } from '@/lib/livestreamStore';

export async function GET() {
  return NextResponse.json(getLivestreamState());
}
