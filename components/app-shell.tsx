'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bell,
  Building2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Radio,
  X,
} from 'lucide-react';
import { AlertsDrawer } from '@/components/alerts-drawer';
import { useCrowd } from '@/components/crowd-provider';
import { logoutSession } from '@/lib/api-client';
import type { DatePreset } from '@/lib/time';

const NAV_ITEMS = [
  { href: '/', label: 'Overview Dashboard', icon: LayoutDashboard },
  { href: '/entries', label: 'Crowd Entries', icon: ClipboardList },
];

const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'last24h', label: '24h' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7d', label: '7 Days' },
];

const ZONE_LEVEL_DOT: Record<string, string> = {
  high: 'bg-rose-500',
  medium: 'bg-amber-500',
  low: 'bg-emerald-500',
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    sites,
    selectedSiteId,
    selectedSite,
    setSelectedSiteId,
    datePreset,
    setDatePreset,
    socketConnected,
    zoneOccupancyByZone,
    unreadAlertsCount,
    clearUnreadAlerts,
    user,
  } = useCrowd();

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutSession();
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  function handleOpenAlerts() {
    clearUnreadAlerts();
    setAlertsOpen(true);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <Link href="/" className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-400 ring-1 ring-indigo-400/30">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">
              CrowdPulse
            </p>
            <p className="text-[11px] text-slate-400">Venue Intelligence</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="px-3 py-4 space-y-1">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Analytics
        </p>
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/50'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {selectedSite && (
        <div className="mx-3 mt-2 rounded-xl border border-slate-800/90 bg-slate-900/70 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Active Zones
            </span>
            <span className="text-[11px] text-slate-500">
              {selectedSite.zones.length} zones
            </span>
          </div>
          <div className="mt-2.5 space-y-2">
            {selectedSite.zones.map((zone) => {
              const liveCount = zoneOccupancyByZone[zone.zoneId];
              return (
                <div
                  key={zone.zoneId}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        ZONE_LEVEL_DOT[zone.securityLevel] ?? 'bg-slate-400'
                      }`}
                    />
                    <span className="truncate text-slate-300">
                      {zone.name.replace(selectedSite.name, '').trim() || zone.name}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                    {typeof liveCount === 'number' ? liveCount : '—'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="mt-auto border-t border-slate-800/80 p-4 space-y-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-slate-900/90 px-3 py-2 text-xs">
          <Radio
            className={`h-3.5 w-3.5 shrink-0 ${
              socketConnected ? 'text-emerald-400 animate-pulse' : 'text-amber-400'
            }`}
          />
          <span className="text-slate-300">
            {socketConnected ? 'Live Telemetry Connected' : 'Connecting Live Stream'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-white">
              {user?.name || user?.email || 'Authenticated User'}
            </p>
            <p className="truncate text-[11px] text-slate-400">
              {user?.role ? `${user.role} · ` : ''}
              {user?.email || 'Active session'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-800 text-slate-400 transition hover:border-slate-700 hover:bg-slate-800 hover:text-white disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10 w-64">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden"
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h1 className="text-base font-semibold text-slate-900 sm:text-lg">
                  {pathname === '/entries' ? 'Crowd Entries' : 'Occupancy & Demographics'}
                </h1>
                {selectedSite && (
                  <p className="flex items-center gap-1.5 text-xs text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    <span>
                      {selectedSite.name} · {selectedSite.city}, {selectedSite.country} (
                      {selectedSite.timezone})
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Site Selector */}
              <div className="relative flex items-center">
                <Building2 className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
                <select
                  aria-label="Select venue site"
                  value={selectedSiteId}
                  onChange={(e) => setSelectedSiteId(e.target.value)}
                  className="h-9 rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-xs font-medium text-slate-700 shadow-2xs outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 sm:text-sm"
                >
                  {sites.length === 0 ? (
                    <option value="">Loading venues...</option>
                  ) : (
                    sites.map((site) => (
                      <option key={site.siteId} value={site.siteId}>
                        {site.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Time Range Selector */}
              <div className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
                {DATE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setDatePreset(preset.value)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                      datePreset === preset.value
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {/* Live Alerts Button */}
              <button
                type="button"
                onClick={handleOpenAlerts}
                className="relative inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <Bell className="h-4 w-4 text-slate-600" />
                <span className="hidden sm:inline">Alerts</span>
                {unreadAlertsCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold text-white tabular-nums">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>

      <AlertsDrawer open={alertsOpen} onClose={() => setAlertsOpen(false)} />
    </div>
  );
}
