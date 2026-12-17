'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Footprints,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useCrowd } from '@/components/crowd-provider';
import {
  ApiError,
  fetchDemographics,
  fetchDwell,
  fetchFootfall,
  fetchOccupancy,
} from '@/lib/api-client';
import {
  formatDwellDuration,
  formatHourLabel,
  getAnalyticsRanges,
  getPresetLabels,
} from '@/lib/time';
import type {
  DemographicsBucket,
  DwellResponse,
  FootfallResponse,
  OccupancyBucket,
} from '@/lib/types';

interface OverviewState {
  footfallCurrent: FootfallResponse | null;
  footfallPrev: FootfallResponse | null;
  dwellCurrent: DwellResponse | null;
  dwellPrev: DwellResponse | null;
  occupancyBuckets: OccupancyBucket[];
  demographicsBuckets: DemographicsBucket[];
}

function calcDeltaPercent(current?: number | null, previous?: number | null): number | null {
  if (
    current === null ||
    current === undefined ||
    previous === null ||
    previous === undefined ||
    previous === 0
  ) {
    return null;
  }
  return ((current - previous) / previous) * 100;
}

function DeltaBadge({
  delta,
  compareLabel,
}: {
  delta: number | null;
  compareLabel: string;
}) {
  if (delta === null) {
    return <span className="text-xs text-slate-400">No prior baseline</span>;
  }
  const positive = delta >= 0;
  return (
    <div className="flex items-center gap-1.5 text-xs">
      <span
        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold tabular-nums ${
          positive
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-rose-50 text-rose-700'
        }`}
      >
        {positive ? (
          <ArrowUpRight className="h-3.5 w-3.5" />
        ) : (
          <ArrowDownRight className="h-3.5 w-3.5" />
        )}
        {positive ? '+' : ''}
        {delta.toFixed(1)}%
      </span>
      <span className="text-slate-500">vs {compareLabel}</span>
    </div>
  );
}

const DEMO_COLORS = ['#4f46e5', '#0ea5e9'];

export function OverviewDashboard() {
  const router = useRouter();
  const {
    selectedSite,
    selectedSiteId,
    sitesLoading,
    sitesError,
    datePreset,
    liveOccupancyBySite,
    socketConnected,
    alerts,
  } = useCrowd();

  const [data, setData] = useState<OverviewState & { settledKey: string }>({
    settledKey: '',
    footfallCurrent: null,
    footfallPrev: null,
    dwellCurrent: null,
    dwellPrev: null,
    occupancyBuckets: [],
    demographicsBuckets: [],
  });
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  const timeZone = selectedSite?.timezone || 'UTC';
  const includeDateInAxis = datePreset === 'last7d';
  const requestKey = selectedSiteId ? `${selectedSiteId}:${datePreset}:${refreshTick}` : '';
  const loading = Boolean(requestKey && data.settledKey !== requestKey);
  const error = errorState && errorState.key === requestKey ? errorState.message : null;
  const { currentLabel, previousLabel } = getPresetLabels(datePreset);

  useEffect(() => {
    if (!selectedSiteId || !selectedSite || !requestKey) return;
    let active = true;
    const ranges = getAnalyticsRanges(datePreset, timeZone, Date.now());

    const currentReq = {
      siteId: selectedSiteId,
      fromUtc: ranges.current.fromUtc,
      toUtc: ranges.current.toUtc,
    };
    const prevReq = {
      siteId: selectedSiteId,
      fromUtc: ranges.previous.fromUtc,
      toUtc: ranges.previous.toUtc,
    };

    Promise.all([
      fetchFootfall(currentReq),
      fetchFootfall(prevReq),
      fetchDwell(currentReq),
      fetchDwell(prevReq),
      fetchOccupancy(currentReq),
      fetchDemographics(currentReq),
    ])
      .then(([ffCurr, ffPrev, dwCurr, dwPrev, occ, dem]) => {
        if (!active) return;
        setErrorState(null);
        setData({
          settledKey: requestKey,
          footfallCurrent: ffCurr,
          footfallPrev: ffPrev,
          dwellCurrent: dwCurr,
          dwellPrev: dwPrev,
          occupancyBuckets: occ.buckets ?? [],
          demographicsBuckets: dem.buckets ?? [],
        });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.push('/login');
          return;
        }
        setData((prev) => ({ ...prev, settledKey: requestKey }));
        setErrorState({
          key: requestKey,
          message: err instanceof Error ? err.message : 'Unable to load analytics data.',
        });
      });

    return () => {
      active = false;
    };
  }, [selectedSiteId, selectedSite, datePreset, timeZone, requestKey, router]);

  const livePayload = selectedSiteId ? liveOccupancyBySite[selectedSiteId] : undefined;

  const latestBucketOccupancy =
    data.occupancyBuckets.length > 0
      ? Math.round(data.occupancyBuckets[data.occupancyBuckets.length - 1].avg)
      : null;

  const previousBucketOccupancy =
    data.occupancyBuckets.length > 1
      ? Math.round(data.occupancyBuckets[data.occupancyBuckets.length - 2].avg)
      : null;

  const liveOccupancyValue =
    livePayload?.siteOccupancy ?? latestBucketOccupancy;

  const occupancyDelta = calcDeltaPercent(
    liveOccupancyValue,
    previousBucketOccupancy
  );

  const footfallDelta = calcDeltaPercent(
    data.footfallCurrent?.footfall,
    data.footfallPrev?.footfall
  );

  const dwellDelta = calcDeltaPercent(
    data.dwellCurrent?.avgDwellMinutes,
    data.dwellPrev?.avgDwellMinutes
  );

  const occupancyChartData = useMemo(
    () =>
      data.occupancyBuckets.map((b) => ({
        time: formatHourLabel(b.utc, timeZone, includeDateInAxis),
        occupancy: Number(b.avg.toFixed(1)),
      })),
    [data.occupancyBuckets, timeZone, includeDateInAxis]
  );

  const demographicsChartData = useMemo(
    () =>
      data.demographicsBuckets.map((b) => ({
        time: formatHourLabel(b.utc, timeZone, includeDateInAxis),
        male: Number(b.male.toFixed(1)),
        female: Number(b.female.toFixed(1)),
      })),
    [data.demographicsBuckets, timeZone, includeDateInAxis]
  );

  const demographicsPieData = useMemo(() => {
    const totals = data.demographicsBuckets.reduce(
      (acc, b) => {
        acc.male += b.male;
        acc.female += b.female;
        return acc;
      },
      { male: 0, female: 0 }
    );

    const maleVal = Math.round(totals.male);
    const femaleVal = Math.round(totals.female);
    const sum = maleVal + femaleVal;

    return [
      {
        name: 'Male',
        value: maleVal,
        pct: sum > 0 ? Math.round((maleVal / sum) * 100) : 0,
      },
      {
        name: 'Female',
        value: femaleVal,
        pct: sum > 0 ? Math.round((femaleVal / sum) * 100) : 0,
      },
    ];
  }, [data.demographicsBuckets]);

  const peakOccupancy = useMemo(() => {
    if (data.occupancyBuckets.length === 0) return null;
    return Math.round(
      Math.max(...data.occupancyBuckets.map((b) => b.avg))
    );
  }, [data.occupancyBuckets]);

  const siteAlerts = useMemo(
    () => alerts.filter((a) => !selectedSiteId || a.siteId === selectedSiteId).slice(0, 4),
    [alerts, selectedSiteId]
  );

  if (sitesError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {sitesError}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-header toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs font-medium text-slate-500">
          Window: <span className="text-slate-700">{currentLabel}</span>
          {' · '}Comparison baseline:{' '}
          <span className="text-slate-700">{previousLabel}</span>
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading || sitesLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/entries"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-slate-800"
          >
            <span>Inspect Crowd Entries</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 3 KPI Summary Cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Live Occupancy */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Occupancy
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    livePayload
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      livePayload && socketConnected
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-slate-400'
                    }`}
                  />
                  {livePayload ? 'LIVE' : 'HOURLY'}
                </span>
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && liveOccupancyValue === null
                  ? '—'
                  : liveOccupancyValue !== null
                    ? liveOccupancyValue.toLocaleString()
                    : '0'}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Users className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <DeltaBadge delta={occupancyDelta} compareLabel="prev hour" />
            {livePayload?.genderCount && (
              <span className="text-xs text-slate-500 tabular-nums">
                M {livePayload.genderCount.male} · F {livePayload.genderCount.female}
              </span>
            )}
          </div>
        </div>

        {/* Today's Footfall */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {datePreset === 'today' ? "Today's Footfall" : `${currentLabel} Footfall`}
              </span>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && !data.footfallCurrent
                  ? '—'
                  : (data.footfallCurrent?.footfall ?? 0).toLocaleString()}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Footprints className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <DeltaBadge delta={footfallDelta} compareLabel={previousLabel.toLowerCase()} />
            {data.footfallPrev && (
              <span className="text-xs text-slate-400 tabular-nums">
                Prev: {data.footfallPrev.footfall.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        {/* Average Dwell Time */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Average Dwell Time
              </span>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {loading && !data.dwellCurrent
                  ? '—'
                  : formatDwellDuration(data.dwellCurrent?.avgDwellMinutes)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="h-5 w-5" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <DeltaBadge delta={dwellDelta} compareLabel={previousLabel.toLowerCase()} />
            {data.dwellCurrent && (
              <span className="text-xs text-slate-400 tabular-nums">
                {data.dwellCurrent.dwellRecords.toLocaleString()} visits
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Charts Row: Overall Occupancy + Demographics Pie */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Overall Occupancy Timeline
              </h2>
              <p className="text-xs text-slate-500">
                Hourly average headcount ({timeZone})
              </p>
            </div>
            {peakOccupancy !== null && (
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 tabular-nums">
                Peak Avg: {peakOccupancy.toLocaleString()}
              </span>
            )}
          </div>

          <div className="h-72 w-full">
            {loading && occupancyChartData.length === 0 ? (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            ) : occupancyChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No occupancy buckets recorded for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={occupancyChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="occupancyGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="occupancy"
                    name="Avg Occupancy"
                    stroke="#4f46e5"
                    strokeWidth={2.25}
                    fillOpacity={1}
                    fill="url(#occupancyGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Demographics Pie Chart */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Demographics Split
            </h2>
            <p className="text-xs text-slate-500">
              Gender distribution across {currentLabel.toLowerCase()}
            </p>
          </div>

          <div className="h-56 w-full">
            {loading && data.demographicsBuckets.length === 0 ? (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            ) : demographicsPieData.every((d) => d.value === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No demographic breakdown available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <PieChart>
                  <Pie
                    data={demographicsPieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {demographicsPieData.map((entry, idx) => (
                      <Cell
                        key={entry.name}
                        fill={DEMO_COLORS[idx % DEMO_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
            {demographicsPieData.map((item, idx) => (
              <div key={item.name} className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="flex items-center gap-2 text-xs text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: DEMO_COLORS[idx] }}
                  />
                  <span>{item.name}</span>
                </div>
                <p className="mt-1 text-base font-semibold text-slate-900 tabular-nums">
                  {item.pct}%
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demographics Timeline (Male vs Female over time) + Recent Live Feed */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs lg:col-span-2">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Demographics Timeline
            </h2>
            <p className="text-xs text-slate-500">
              Male vs. Female hourly presence over time
            </p>
          </div>

          <div className="h-72 w-full">
            {loading && demographicsChartData.length === 0 ? (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            ) : demographicsChartData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-slate-400">
                No demographic timeline data for this period.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart
                  data={demographicsChartData}
                  margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 10px 25px -5px rgb(15 23 42 / 0.1)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="male"
                    name="Male"
                    stroke="#4f46e5"
                    strokeWidth={2.25}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="female"
                    name="Female"
                    stroke="#0ea5e9"
                    strokeWidth={2.25}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Live Site Activity Stream */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs flex flex-col">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Live Zone Feed
              </h2>
              <p className="text-xs text-slate-500">
                Latest movement alerts for this venue
              </p>
            </div>
            <span
              className={`h-2 w-2 rounded-full ${
                socketConnected ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
              }`}
            />
          </div>

          <div className="flex-1 space-y-2.5">
            {siteAlerts.length === 0 ? (
              <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 text-center px-4">
                <p className="text-xs text-slate-400">
                  Waiting for live entry/exit events at {selectedSite?.name || 'selected site'}...
                </p>
              </div>
            ) : (
              siteAlerts.map((alert) => (
                <div
                  key={alert.eventId}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {alert.personName}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {alert.direction} · {alert.zoneName}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${
                      alert.severity === 'high'
                        ? 'bg-rose-100 text-rose-700'
                        : alert.severity === 'medium'
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {alert.severity}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
