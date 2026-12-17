const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type DatePreset = 'today' | 'last24h' | 'yesterday' | 'last7d';

function getDatePartsInTimeZone(epochMs: number, timeZone: string) {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const parts = formatter.formatToParts(new Date(epochMs));
  const map: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Converts a midnight (00:00:00) date in the given IANA timezone to UTC epoch millis.
 */
export function startOfDayInTimeZoneUtc(epochMs: number, timeZone: string): number {
  const { year, month, day } = getDatePartsInTimeZone(epochMs, timeZone);
  const targetAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);

  const tzAtGuess = getDatePartsInTimeZone(targetAsUtc, timeZone);
  const tzGuessAsUtc = Date.UTC(
    tzAtGuess.year,
    tzAtGuess.month - 1,
    tzAtGuess.day,
    tzAtGuess.hour,
    tzAtGuess.minute,
    tzAtGuess.second
  );
  const offset = tzGuessAsUtc - targetAsUtc;
  return targetAsUtc - offset;
}

export function getPresetLabels(preset: DatePreset): {
  currentLabel: string;
  previousLabel: string;
} {
  switch (preset) {
    case 'today':
      return { currentLabel: 'Today', previousLabel: 'Yesterday (same time)' };
    case 'yesterday':
      return { currentLabel: 'Yesterday', previousLabel: 'Day before' };
    case 'last7d':
      return { currentLabel: 'Last 7 days', previousLabel: 'Prior 7 days' };
    case 'last24h':
    default:
      return { currentLabel: 'Last 24 hours', previousLabel: 'Prior 24 hours' };
  }
}

export function getAnalyticsRanges(
  preset: DatePreset,
  timeZone: string,
  nowMs: number
): {
  current: { fromUtc: number; toUtc: number; label: string };
  previous: { fromUtc: number; toUtc: number; label: string };
} {
  const todayStart = startOfDayInTimeZoneUtc(nowMs, timeZone);

  switch (preset) {
    case 'today': {
      const yesterdayStart = startOfDayInTimeZoneUtc(todayStart - 12 * 60 * 60 * 1000, timeZone);
      const elapsedToday = Math.max(nowMs - todayStart, 60_000);
      return {
        current: { fromUtc: todayStart, toUtc: nowMs, label: 'Today' },
        previous: {
          fromUtc: yesterdayStart,
          toUtc: Math.min(yesterdayStart + elapsedToday, todayStart),
          label: 'Yesterday (same time)',
        },
      };
    }
    case 'yesterday': {
      const yesterdayStart = startOfDayInTimeZoneUtc(todayStart - 12 * 60 * 60 * 1000, timeZone);
      const dayBeforeStart = startOfDayInTimeZoneUtc(yesterdayStart - 12 * 60 * 60 * 1000, timeZone);
      return {
        current: { fromUtc: yesterdayStart, toUtc: todayStart, label: 'Yesterday' },
        previous: { fromUtc: dayBeforeStart, toUtc: yesterdayStart, label: 'Day before' },
      };
    }
    case 'last7d': {
      const fromUtc = nowMs - 7 * MS_PER_DAY;
      return {
        current: { fromUtc, toUtc: nowMs, label: 'Last 7 days' },
        previous: { fromUtc: fromUtc - 7 * MS_PER_DAY, toUtc: fromUtc, label: 'Prior 7 days' },
      };
    }
    case 'last24h':
    default: {
      const fromUtc = nowMs - MS_PER_DAY;
      return {
        current: { fromUtc, toUtc: nowMs, label: 'Last 24 hours' },
        previous: { fromUtc: fromUtc - MS_PER_DAY, toUtc: fromUtc, label: 'Prior 24 hours' },
      };
    }
  }
}

export function formatHourLabel(utc: number, timeZone: string, includeDate = false): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    ...(includeDate ? { month: 'short', day: 'numeric' } : {}),
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(utc));
}

export function formatDateTimeInTimeZone(utc: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(utc));
}

export function formatDwellDuration(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) {
    return '—';
  }
  if (minutes < 1) {
    return `${Math.round(minutes * 60)}s`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs > 0) {
    return `${hrs}h ${mins}m`;
  }
  return `${minutes.toFixed(1)} min`;
}
