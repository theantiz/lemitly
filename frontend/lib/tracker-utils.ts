import {
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  differenceInSeconds,
  differenceInMilliseconds,
  format,
} from 'date-fns';
import type { GmailAccount, ServiceTracker } from '@/types';

/**
 * Returns the backend-provided restore date. The frontend never computes
 * restore dates — it always trusts the value returned by the API.
 */
export function getRestoreDate(tracker: ServiceTracker): Date | null {
  if (!tracker.restoreAt) return null;
  return new Date(tracker.restoreAt);
}

/**
 * Progress percentage, derived only from the backend's `last_limit_hit_at`
 * and `restore_at` against the current time. Status is NOT computed here —
 * the tracker's `status` field is authoritative.
 */
export function getProgressPercent(
  tracker: ServiceTracker,
  now: Date = new Date()
): number {
  if (Number.isFinite(tracker.progressPercentage)) {
    return Math.min(100, Math.max(0, Math.round(tracker.progressPercentage)));
  }
  if (!tracker.lastLimitHitAt || !tracker.restoreAt) return 0;
  const start = new Date(tracker.lastLimitHitAt);
  const end = new Date(tracker.restoreAt);
  const total = differenceInMilliseconds(end, start);
  if (total <= 0) return 100;
  const elapsed = differenceInMilliseconds(now, start);
  if (elapsed <= 0) return 0;
  if (now >= end) return 100;
  return Math.min(100, Math.max(0, Math.round((elapsed / total) * 100)));
}

/** Whole days elapsed since the cooldown started (for "13 / 30 Days" text). */
export function getDaysElapsed(
  tracker: ServiceTracker,
  now: Date = new Date()
): number {
  if (!tracker.lastLimitHitAt) return 0;
  return Math.max(0, differenceInDays(now, new Date(tracker.lastLimitHitAt)));
}

export interface RemainingTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** Pre-formatted compact label e.g. "29d 12h", "4h 15m", "12m", "4s", or "Ready". */
  label: string;
}

/**
 * Countdown is simply restore_at minus the current time. Status comes from
 * the backend; when it is not "cooling" (or no restore date) we show Ready.
 */
export function getRemainingTime(
  tracker: ServiceTracker,
  now: Date = new Date()
): RemainingTime {
  if (tracker.status !== 'cooling' || !tracker.restoreAt) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, label: 'Ready' };
  }

  const end = new Date(tracker.restoreAt);
  const msLeft = differenceInMilliseconds(end, now);
  if (msLeft <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, label: 'Ready' };
  }

  const days = Math.max(0, differenceInDays(end, now));
  const hours = Math.max(0, differenceInHours(end, now) - days * 24);
  const minutes = Math.max(
    0,
    differenceInMinutes(end, now) - days * 1440 - hours * 60
  );
  const seconds = Math.max(
    0,
    differenceInSeconds(end, now) - days * 86400 - hours * 3600 - minutes * 60
  );

  let label: string;
  if (days > 0) {
    label = `${days}d ${hours}h`;
  } else if (hours > 0) {
    label = `${hours}h ${minutes}m`;
  } else if (minutes > 0) {
    label = `${minutes}m ${seconds}s`;
  } else {
    label = `${seconds}s`;
  }

  return { days, hours, minutes, seconds, label };
}

export function formatDateTime(date: string | null): string {
  if (!date) return 'Not Started';
  return format(new Date(date), "MMM d, yyyy 'at' h:mm a");
}

export function formatDate(date: string | null): string {
  if (!date) return 'Not Started';
  return format(new Date(date), 'MMM d, yyyy');
}

export function initialsFromEmail(email: string): string {
  const [name] = email.split('@');
  const parts = name.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/** Combine a calendar date and a time string ("HH:mm") into a single Date. */
export function combineDateAndTime(date: Date, time: string): Date {
  const [hours, minutes] = time.split(':').map((n) => parseInt(n, 10));
  const result = new Date(date);
  result.setHours(hours || 0, minutes || 0, 0, 0);
  return result;
}

export function toLocalDateInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function toLocalTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// Account-level helpers
// ---------------------------------------------------------------------------

export interface AccountSummary {
  /** Provider name the user can use right now, or null if none are ready. */
  nextAvailable: string | null;
  /** Short human-readable label for the account header. */
  label: string;
  /** True if at least one tracker is ready. */
  hasReady: boolean;
  /** True if every tracker is cooling down. */
  allCooling: boolean;
}

/**
 * Build the "Next Available" summary for an account header.
 * Prioritises ready providers so the user immediately sees what they can use.
 */
export function getAccountSummary(account: GmailAccount): AccountSummary {
  const ready = account.trackers.filter((t) => t.status === 'ready');
  const cooling = account.trackers.filter((t) => t.status === 'cooling');

  const nextAvailable = ready.length > 0 ? ready[0].provider.name : null;
  const hasReady = ready.length > 0;
  const allCooling = cooling.length === account.trackers.length && account.trackers.length > 0;

  let label: string;
  if (hasReady) {
    const names = ready.map((t) => t.provider.name);
    if (names.length === 1) {
      label = `Available: ${names[0]}`;
    } else {
      label = `Available: ${names.join(', ')}`;
    }
  } else if (allCooling) {
    const soonest = cooling
      .filter((t) => t.restoreAt)
      .sort(
        (a, b) =>
          new Date(a.restoreAt!).getTime() - new Date(b.restoreAt!).getTime()
      )[0];
    label = soonest?.restoreAt
      ? `Restores ${formatDate(soonest.restoreAt)}`
      : 'All cooling down';
  } else {
    label = `${account.trackers.length} tracker${account.trackers.length === 1 ? '' : 's'}`;
  }

  return { nextAvailable, label, hasReady, allCooling };
}

/** Earliest restore timestamp among cooling trackers, or null. */
export function getSoonestRestoreAt(account: GmailAccount): string | null {
  const times = account.trackers
    .filter((t) => t.status === 'cooling' && t.restoreAt)
    .map((t) => new Date(t.restoreAt!).getTime());
  if (times.length === 0) return null;
  const min = Math.min(...times);
  return new Date(min).toISOString();
}
