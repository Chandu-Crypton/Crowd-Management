import type {
  AnalyticsRangeRequest,
  DemographicsResponse,
  DwellResponse,
  EntryExitRequest,
  EntryExitResponse,
  FootfallResponse,
  OccupancyResponse,
  Site,
} from '@/lib/types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    errorMessage?: string;
    message?: string;
  };

  if (!res.ok) {
    throw new ApiError(
      data.errorMessage || data.message || `Request failed (${res.status})`,
      res.status
    );
  }

  return data as T;
}

export async function loginSession(email: string, password: string) {
  return requestJson<{ authenticated: boolean; user?: { email?: string; name?: string; role?: string } }>(
    '/api/auth/session',
    {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }
  );
}

export async function logoutSession() {
  return requestJson<{ authenticated: boolean }>('/api/auth/session', {
    method: 'DELETE',
  });
}

export async function fetchSites(): Promise<Site[]> {
  return requestJson<Site[]>('/api/backend/sites', { method: 'GET' });
}

export async function fetchFootfall(payload: AnalyticsRangeRequest): Promise<FootfallResponse> {
  return requestJson<FootfallResponse>('/api/backend/analytics/footfall', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchDwell(payload: AnalyticsRangeRequest): Promise<DwellResponse> {
  return requestJson<DwellResponse>('/api/backend/analytics/dwell', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchOccupancy(payload: AnalyticsRangeRequest): Promise<OccupancyResponse> {
  return requestJson<OccupancyResponse>('/api/backend/analytics/occupancy', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchDemographics(payload: AnalyticsRangeRequest): Promise<DemographicsResponse> {
  return requestJson<DemographicsResponse>('/api/backend/analytics/demographics', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchEntryExit(payload: EntryExitRequest): Promise<EntryExitResponse> {
  return requestJson<EntryExitResponse>('/api/backend/analytics/entry-exit', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
