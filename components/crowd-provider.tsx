'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/navigation';
import { ApiError, fetchSites } from '@/lib/api-client';
import type { DatePreset } from '@/lib/time';
import type { AlertEventPayload, LiveOccupancyPayload, Site } from '@/lib/types';

interface SessionUser {
  email?: string;
  name?: string;
  role?: string;
}

interface CrowdContextValue {
  sites: Site[];
  sitesLoading: boolean;
  sitesError: string | null;
  selectedSiteId: string;
  selectedSite: Site | null;
  setSelectedSiteId: (siteId: string) => void;
  datePreset: DatePreset;
  setDatePreset: (preset: DatePreset) => void;
  socketConnected: boolean;
  socketError: string | null;
  liveOccupancyBySite: Record<string, LiveOccupancyPayload>;
  zoneOccupancyByZone: Record<string, number>;
  alerts: AlertEventPayload[];
  unreadAlertsCount: number;
  clearUnreadAlerts: () => void;
  user: SessionUser | null;
}

const CrowdContext = createContext<CrowdContextValue | null>(null);

export function CrowdProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [sites, setSites] = useState<Site[]>([]);
  const [sitesLoading, setSitesLoading] = useState(true);
  const [sitesError, setSitesError] = useState<string | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('');
  const [datePreset, setDatePreset] = useState<DatePreset>('today');

  const [socketConnected, setSocketConnected] = useState(false);
  const [socketError, setSocketError] = useState<string | null>(null);
  const [liveOccupancyBySite, setLiveOccupancyBySite] = useState<
    Record<string, LiveOccupancyPayload>
  >({});
  const [zoneOccupancyByZone, setZoneOccupancyByZone] = useState<Record<string, number>>({});
  const [alerts, setAlerts] = useState<AlertEventPayload[]>([]);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        const [sitesData, sessionRes] = await Promise.all([
          fetchSites(),
          fetch('/api/auth/session').then((r) => (r.ok ? r.json() : null)),
        ]);

        if (!active) return;
        setSites(sitesData);
        if (sitesData.length > 0) {
          setSelectedSiteId((prev) =>
            prev && sitesData.some((s) => s.siteId === prev)
              ? prev
              : sitesData[0].siteId
          );
        }
        if (sessionRes?.user) {
          setUser(sessionRes.user);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.push('/login');
          return;
        }
        setSitesError(err instanceof Error ? err.message : 'Failed to load sites');
      } finally {
        if (active) setSitesLoading(false);
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    const source = new EventSource('/api/realtime/stream');

    source.addEventListener('status', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as {
          connected?: boolean;
          error?: string;
        };
        setSocketConnected(Boolean(payload.connected));
        setSocketError(payload.error ?? null);
      } catch {
        // ignore malformed status payload
      }
    });

    source.addEventListener('live_occupancy', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as LiveOccupancyPayload;
        if (!payload.siteId) return;
        setLiveOccupancyBySite((prev) => ({
          ...prev,
          [payload.siteId]: payload,
        }));
        if (payload.zoneId && typeof payload.zoneOccupancy === 'number') {
          setZoneOccupancyByZone((prev) => ({
            ...prev,
            [payload.zoneId]: payload.zoneOccupancy,
          }));
        }
      } catch {
        // ignore malformed payload
      }
    });

    source.addEventListener('alert', (event) => {
      try {
        const payload = JSON.parse((event as MessageEvent).data) as AlertEventPayload;
        setAlerts((prev) => {
          const exists = prev.some((item) => item.eventId === payload.eventId);
          if (exists) return prev;
          return [payload, ...prev].slice(0, 50);
        });
        setUnreadAlertsCount((c) => Math.min(c + 1, 99));
      } catch {
        // ignore malformed payload
      }
    });

    source.onerror = () => {
      setSocketConnected(false);
    };

    return () => {
      source.close();
    };
  }, []);

  const clearUnreadAlerts = useCallback(() => {
    setUnreadAlertsCount(0);
  }, []);

  const selectedSite = useMemo(
    () => sites.find((s) => s.siteId === selectedSiteId) ?? null,
    [sites, selectedSiteId]
  );

  const value = useMemo<CrowdContextValue>(
    () => ({
      sites,
      sitesLoading,
      sitesError,
      selectedSiteId,
      selectedSite,
      setSelectedSiteId,
      datePreset,
      setDatePreset,
      socketConnected,
      socketError,
      liveOccupancyBySite,
      zoneOccupancyByZone,
      alerts,
      unreadAlertsCount,
      clearUnreadAlerts,
      user,
    }),
    [
      sites,
      sitesLoading,
      sitesError,
      selectedSiteId,
      selectedSite,
      datePreset,
      socketConnected,
      socketError,
      liveOccupancyBySite,
      zoneOccupancyByZone,
      alerts,
      unreadAlertsCount,
      clearUnreadAlerts,
      user,
    ]
  );

  return <CrowdContext.Provider value={value}>{children}</CrowdContext.Provider>;
}

export function useCrowd() {
  const ctx = useContext(CrowdContext);
  if (!ctx) {
    throw new Error('useCrowd must be used inside CrowdProvider');
  }
  return ctx;
}
