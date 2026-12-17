import { NextRequest, NextResponse } from 'next/server';
import {
  API_BASE_URL,
  SESSION_COOKIE_NAME,
  extractUserFromToken,
  getSessionToken,
} from '@/lib/server-api';

export async function GET() {
  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: extractUserFromToken(token),
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = body.email?.trim() ?? '';
    const password = body.password ?? '';

    if (!email || !password) {
      return NextResponse.json(
        { errorMessage: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const upstream = await fetch(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
      cache: 'no-store',
    });

    const data = (await upstream.json().catch(() => ({}))) as {
      token?: string;
      errorMessage?: string;
      message?: string;
    };

    if (!upstream.ok || !data.token) {
      return NextResponse.json(
        {
          errorMessage:
            data.errorMessage || data.message || 'Invalid email or password.',
        },
        { status: upstream.status === 200 ? 401 : upstream.status }
      );
    }

    const response = NextResponse.json({
      authenticated: true,
      user: {
        email,
        ...extractUserFromToken(data.token),
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, data.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12, // 12 hours
    });

    return response;
  } catch {
    return NextResponse.json(
      { errorMessage: 'Unable to reach authentication service. Please try again.' },
      { status: 502 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}
