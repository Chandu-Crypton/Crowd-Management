'use client';

import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Bell, ShieldAlert, X } from 'lucide-react';
import { useCrowd } from '@/components/crowd-provider';
import { formatDateTimeInTimeZone } from '@/lib/time';

interface AlertsDrawerProps {
  open: boolean;
  onClose: () => void;
}

const SEVERITY_BADGE: Record<string, string> = {
  high: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  low: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
};

export function AlertsDrawer({ open, onClose }: AlertsDrawerProps) {
  const { alerts, selectedSite, socketConnected } = useCrowd();
  const [onlySelectedSite, setOnlySelectedSite] = useState(true);

  const visibleAlerts = useMemo(() => {
    if (!onlySelectedSite || !selectedSite) return alerts;
    return alerts.filter((a) => a.siteId === selectedSite.siteId);
  }, [alerts, onlySelectedSite, selectedSite]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        aria-label="Live Zone Alerts"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <Bell className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Real-Time Movement Alerts
              </h2>
              <p className="text-xs text-slate-500">
                {socketConnected ? 'Streaming live via Socket.IO' : 'Connecting to live stream...'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close alerts"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-5 py-2.5">
          <span className="text-xs font-medium text-slate-600">
            Showing {visibleAlerts.length} recent event{visibleAlerts.length === 1 ? '' : 's'}
          </span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setOnlySelectedSite(true)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                onlySelectedSite
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Current Site
            </button>
            <button
              type="button"
              onClick={() => setOnlySelectedSite(false)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                !onlySelectedSite
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Sites
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {visibleAlerts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <p className="text-sm font-medium text-slate-700">No alerts captured yet</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Live entry and exit movements will appear here automatically as visitors move across zones.
              </p>
            </div>
          ) : (
            visibleAlerts.map((alert) => {
              const isEntry = alert.direction?.includes('entry');
              const sevClass =
                SEVERITY_BADGE[alert.severity?.toLowerCase()] ||
                'bg-slate-100 text-slate-700 ring-slate-500/20';
              const tz = selectedSite?.timezone || 'UTC';

              return (
                <div
                  key={alert.eventId}
                  className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-2xs transition hover:border-slate-300"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${
                          isEntry
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-sky-50 text-sky-600'
                        }`}
                      >
                        {isEntry ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {alert.personName}
                        </p>
                        <p className="text-xs text-slate-500 capitalize">
                          {alert.direction?.replace('-', ' ')} · {alert.siteName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ring-1 ring-inset ${sevClass}`}
                    >
                      {alert.severity}
                    </span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-500">
                    <span className="truncate font-medium text-slate-700">
                      {alert.zoneName}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {formatDateTimeInTimeZone(alert.ts, tz)}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
