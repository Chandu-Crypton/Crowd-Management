import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'cms_token';

export const API_BASE_URL =
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  'https://hiring-dev.internal.kloudspot.com';

export interface SessionUser {
  email?: string;
  name?: string;
  role?: string;
}

export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(base64, 'base64').toString('utf8');
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function extractUserFromToken(token: string): SessionUser {
  const payload = decodeJwtPayload(token);
  if (!payload) return {};
  return {
    email: typeof payload.email === 'string' ? payload.email : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    role: typeof payload.role === 'string' ? payload.role : undefined,
  };
}

export function isJwtExpired(token: string): boolean {
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number') return false;
  return Date.now() >= payload.exp * 1000;
}

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token || isJwtExpired(token)) {
    return null;
  }
  return token;
}

const ALLOWED_PROXY_PATHS = new Set([
  'sites',
  'health/secure',
  'sim/start',
  'sim/stop',
  'analytics/footfall',
  'analytics/dwell',
  'analytics/occupancy',
  'analytics/demographics',
  'analytics/entry-exit',
]);

export function isAllowedBackendPath(segments: string[]): boolean {
  const joined = segments.join('/');
  if (ALLOWED_PROXY_PATHS.has(joined)) return true;
  if (segments.length === 2 && segments[0] === 'sites' && /^[\w-]+$/.test(segments[1])) {
    return true;
  }
  return false;
}
