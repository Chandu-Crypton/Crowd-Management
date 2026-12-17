'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useCrowd } from '@/components/crowd-provider';
import { ApiError, fetchEntryExit } from '@/lib/api-client';
import {
  formatDateTimeInTimeZone,
  formatDwellDuration,
  getAnalyticsRanges,
  getPresetLabels,
} from '@/lib/time';
import type { EntryExitResponse } from '@/lib/types';

const PAGE_SIZES = [10, 20, 50];

const SEVERITY_DOT: Record<string, string> = {
  high: 'bg-rose-500',
  medium: 'bg-amber-500',
  low: 'bg-emerald-500',
};

export function CrowdEntriesView() {
  const router = useRouter();
  const { selectedSite, selectedSiteId, datePreset, sitesError } = useCrowd();

  const contextKey = `${selectedSiteId}:${datePreset}`;
  const [pageState, setPageState] = useState<{ contextKey: string; page: number }>({
    contextKey: '',
    page: 1,
  });
  const [pageSize, setPageSize] = useState(20);
  const [refreshTick, setRefreshTick] = useState(0);
  const [result, setResult] = useState<{
    settledKey: string;
    data: EntryExitResponse | null;
  }>({ settledKey: '', data: null });
  const [errorState, setErrorState] = useState<{ key: string; message: string } | null>(
    null
  );

  const pageNumber = pageState.contextKey === contextKey ? pageState.page : 1;
  const timeZone = selectedSite?.timezone || 'UTC';
  const requestKey = selectedSiteId
    ? `${contextKey}:${pageSize}:${pageNumber}:${refreshTick}`
    : '';
  const loading = Boolean(requestKey && result.settledKey !== requestKey);
  const error = errorState && errorState.key === requestKey ? errorState.message : null;
  const { currentLabel } = getPresetLabels(datePreset);

  useEffect(() => {
    if (!selectedSiteId || !requestKey) return;
    let active = true;
    const ranges = getAnalyticsRanges(datePreset, timeZone, Date.now());

    fetchEntryExit({
      siteId: selectedSiteId,
      fromUtc: ranges.current.fromUtc,
      toUtc: ranges.current.toUtc,
      pageSize,
      pageNumber,
    })
      .then((res) => {
        if (!active) return;
        setErrorState(null);
        setResult({ settledKey: requestKey, data: res });
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.push('/login');
          return;
        }
        setResult((prev) => ({ ...prev, settledKey: requestKey }));
        setErrorState({
          key: requestKey,
          message: err instanceof Error ? err.message : 'Unable to load crowd entries.',
        });
      });

    return () => {
      active = false;
    };
  }, [selectedSiteId, datePreset, timeZone, pageSize, pageNumber, requestKey, router]);

  if (sitesError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {sitesError}
      </div>
    );
  }

  const data = result.data;
  const records = data?.records ?? [];
  const totalRecords = data?.totalRecords ?? 0;
  const totalPages = Math.max(data?.totalPages ?? 1, 1);
  const startRecord = totalRecords === 0 ? 0 : (pageNumber - 1) * pageSize + 1;
  const endRecord = Math.min(pageNumber * pageSize, totalRecords);

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Overview
          </Link>
          <p className="text-xs text-slate-500">
            Showing <span className="font-medium text-slate-700">{currentLabel}</span>
            {' · '}
            <span className="font-semibold text-slate-800 tabular-nums">
              {totalRecords.toLocaleString()}
            </span>{' '}
            visit record{totalRecords === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Rows</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPageState({ contextKey, page: 1 });
              }}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-500"
            >
              {PAGE_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => setRefreshTick((t) => t + 1)}
            disabled={loading}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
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

      {/* Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/90 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th scope="col" className="px-5 py-3.5">
                  Visitor Name
                </th>
                <th scope="col" className="px-5 py-3.5">
                  Gender
                </th>
                <th scope="col" className="px-5 py-3.5">
                  Zone
                </th>
                <th scope="col" className="px-5 py-3.5">
                  Entry Time
                </th>
                <th scope="col" className="px-5 py-3.5">
                  Exit Time
                </th>
                <th scope="col" className="px-5 py-3.5 text-right">
                  Dwell Time
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading && records.length === 0 ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <tr key={idx}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-5 w-full animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : records.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center">
                    <div className="mx-auto flex max-w-xs flex-col items-center">
                      <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                        <Users className="h-5 w-5" />
                      </div>
                      <p className="text-sm font-medium text-slate-700">
                        No crowd entry records found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try selecting a different time window or venue.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                records.map((record) => {
                  const isInside = record.exitUtc === null;
                  const genderLabel = record.gender
                    ? record.gender.charAt(0).toUpperCase() + record.gender.slice(1)
                    : '—';

                  return (
                    <tr
                      key={`${record.personId}-${record.entryUtc}`}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="font-medium text-slate-900">
                          {record.personName}
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {record.personId.slice(0, 8)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            record.gender?.toLowerCase() === 'male'
                              ? 'bg-indigo-50 text-indigo-700'
                              : record.gender?.toLowerCase() === 'female'
                                ? 'bg-sky-50 text-sky-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {genderLabel}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <div className="flex items-center gap-2 text-xs text-slate-700">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              SEVERITY_DOT[record.severity?.toLowerCase()] ?? 'bg-slate-400'
                            }`}
                          />
                          <span>{record.zoneName}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-700 tabular-nums">
                        {formatDateTimeInTimeZone(record.entryUtc, timeZone)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs tabular-nums">
                        {isInside ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Inside Venue
                          </span>
                        ) : (
                          <span className="text-slate-700">
                            {formatDateTimeInTimeZone(record.exitUtc as number, timeZone)}
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs font-medium text-slate-800 tabular-nums">
                        {isInside ? (
                          <span className="text-slate-400">Active</span>
                        ) : (
                          formatDwellDuration(record.dwellMinutes)
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-5 py-3.5">
          <p className="text-xs text-slate-600 tabular-nums">
            Showing <span className="font-semibold text-slate-900">{startRecord}</span>–
            <span className="font-semibold text-slate-900">{endRecord}</span> of{' '}
            <span className="font-semibold text-slate-900">
              {totalRecords.toLocaleString()}
            </span>
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pageNumber <= 1 || loading}
              onClick={() =>
                setPageState({ contextKey, page: Math.max(1, pageNumber - 1) })
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </button>

            <span className="px-2 text-xs font-medium text-slate-600 tabular-nums">
              Page {pageNumber} of {totalPages.toLocaleString()}
            </span>

            <button
              type="button"
              disabled={pageNumber >= totalPages || loading}
              onClick={() =>
                setPageState({
                  contextKey,
                  page: Math.min(totalPages, pageNumber + 1),
                })
              }
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
