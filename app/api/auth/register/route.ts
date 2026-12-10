import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { registerUser } from '@/lib/authServer';

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  name: z.string().min(2).max(80),
  username: z.string().min(2).max(40),
  subscription: z.enum(['free', 'pro', 'elite']).default('free'),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed. Password must be at least 8 characters.' },
        { status: 400 }
      );
    }

    const result = await registerUser(parsed.data);
    return NextResponse.json(
      {
        user: result.user,
        message: 'Verification code dispatched to your email.',
        verificationCodePreview: result.verificationCodePreview,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Registration failed.' },
      { status: 409 }
    );
  }
}
