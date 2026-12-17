import { NextRequest, NextResponse } from 'next/server';
import {
  API_BASE_URL,
  SESSION_COOKIE_NAME,
  getSessionToken,
  isAllowedBackendPath,
} from '@/lib/server-api';

async function forwardRequest(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
  method: 'GET' | 'POST'
) {
  const { path } = await context.params;
  if (!isAllowedBackendPath(path)) {
    return NextResponse.json({ errorMessage: 'Endpoint not allowed' }, { status: 403 });
  }

  const token = await getSessionToken();
  if (!token) {
    return NextResponse.json({ errorMessage: 'Unauthorized' }, { status: 401 });
  }

  const targetUrl = `${API_BASE_URL}/api/${path.join('/')}`;
  const init: RequestInit = {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
    },
    cache: 'no-store',
  };

  if (method === 'POST') {
    init.body = await request.text();
  }

  try {
    const upstream = await fetch(targetUrl, init);
    const text = await upstream.text();
    let json: unknown = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = { message: text };
    }

    const res = NextResponse.json(json, { status: upstream.status });
    if (upstream.status === 401) {
      res.cookies.delete(SESSION_COOKIE_NAME);
    }
    return res;
  } catch {
    return NextResponse.json(
      { errorMessage: 'Backend service unavailable' },
      { status: 502 }
    );
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return forwardRequest(request, context, 'GET');
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  return forwardRequest(request, context, 'POST');
}
