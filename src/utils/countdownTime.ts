export type CountdownManualOverride = 'auto' | 'open' | 'closed';

export interface OpeningScheduleInput {
  enabled: boolean;
  openDate: string; // YYYY-MM-DD
  openTime: string; // HH:mm
  timezone: string; // IANA timezone, e.g. Asia/Kolkata
  manualOverride: CountdownManualOverride;
}

export interface RemainingParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  completed: boolean;
}

export type OpeningReason =
  | 'disabled'
  | 'manual_open'
  | 'manual_closed'
  | 'scheduled_future'
  | 'scheduled_reached';

export interface OpeningEvaluation {
  enabled: boolean;
  opensAtMs: number | null;
  opensAtIso: string | null;
  timezone: string;
  manualOverride: CountdownManualOverride;
  isOpened: boolean;
  reason: OpeningReason;
}

export const COMMON_TIMEZONES: { value: string; label: string }[] = [
  { value: 'Asia/Kolkata', label: 'India (IST · Asia/Kolkata)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST · Asia/Dubai)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT · Asia/Singapore)' },
  { value: 'Europe/London', label: 'London (GMT/BST · Europe/London)' },
  { value: 'Europe/Paris', label: 'Paris / Berlin (CET/CEST)' },
  { value: 'America/New_York', label: 'New York (EST/EDT)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PST/PDT)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
  { value: 'UTC', label: 'UTC' },
];

export function isValidTimeZone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimeZone(tz?: string | null): string {
  const candidate = (tz ?? '').trim();
  return isValidTimeZone(candidate) ? candidate : 'Asia/Kolkata';
}

function getTzOffsetMs(utcMs: number, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date(utcMs));
  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') {
      map[p.type] = Number(p.value);
    }
  }
  const hour = map.hour === 24 ? 0 : map.hour;
  const asUtc = Date.UTC(map.year, map.month - 1, map.day, hour, map.minute, map.second);
  return asUtc - utcMs;
}

/**
 * Converts a local date (YYYY-MM-DD) and time (HH:mm) in a specific IANA timezone
 * into an exact UTC epoch timestamp in milliseconds. Uses a two-pass offset
 * lookup so DST transitions resolve accurately.
 */
export function zonedDateTimeToUtcMs(
  dateStr: string,
  timeStr: string,
  timeZoneInput?: string
): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const timeMatch = /^(\d{2}):(\d{2})/.exec(timeStr || '00:00');
  if (!timeMatch) return null;

  const [year, month, day] = dateStr.split('-').map(Number);
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  const timeZone = normalizeTimeZone(timeZoneInput);
  const guessUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const offset1 = getTzOffsetMs(guessUtc, timeZone);
  const pass1 = guessUtc - offset1;
  const offset2 = getTzOffsetMs(pass1, timeZone);
  return guessUtc - offset2;
}

export function evaluateOpeningState(
  input: Partial<OpeningScheduleInput> | null | undefined,
  nowMs: number
): OpeningEvaluation {
  const enabled = Boolean(input?.enabled);
  const timezone = normalizeTimeZone(input?.timezone);
  const manualOverride: CountdownManualOverride =
    input?.manualOverride === 'open' || input?.manualOverride === 'closed'
      ? input.manualOverride
      : 'auto';

  const opensAtMs =
    input?.openDate && input?.openTime
      ? zonedDateTimeToUtcMs(input.openDate, input.openTime, timezone)
      : input?.openDate
      ? zonedDateTimeToUtcMs(input.openDate, '00:00', timezone)
      : null;
  const opensAtIso = opensAtMs !== null ? new Date(opensAtMs).toISOString() : null;

  if (manualOverride === 'open') {
    return {
      enabled,
      opensAtMs,
      opensAtIso,
      timezone,
      manualOverride,
      isOpened: true,
      reason: 'manual_open',
    };
  }

  if (manualOverride === 'closed') {
    return {
      enabled,
      opensAtMs,
      opensAtIso,
      timezone,
      manualOverride,
      isOpened: false,
      reason: 'manual_closed',
    };
  }

  if (!enabled) {
    return {
      enabled: false,
      opensAtMs,
      opensAtIso,
      timezone,
      manualOverride,
      isOpened: true,
      reason: 'disabled',
    };
  }

  if (opensAtMs === null) {
    return {
      enabled: true,
      opensAtMs: null,
      opensAtIso: null,
      timezone,
      manualOverride,
      isOpened: true,
      reason: 'scheduled_reached',
    };
  }

  const isOpened = nowMs >= opensAtMs;
  return {
    enabled: true,
    opensAtMs,
    opensAtIso,
    timezone,
    manualOverride,
    isOpened,
    reason: isOpened ? 'scheduled_reached' : 'scheduled_future',
  };
}

export function getRemainingParts(targetMs: number | null, nowMs: number): RemainingParts {
  if (targetMs === null) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, completed: true };
  }
  const diff = Math.max(0, targetMs - nowMs);
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
    completed: diff <= 0,
  };
}

export function formatOpeningDateTime(iso: string | null, timeZone?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const tz = normalizeTimeZone(timeZone);
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: tz,
      weekday: 'short',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
