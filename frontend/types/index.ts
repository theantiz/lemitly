import type { LucideIcon } from 'lucide-react';

export type TrackerStatus = 'ready' | 'cooling';

/**
 * Extensible provider id. Known providers are listed explicitly; arbitrary
 * string values are allowed so new providers can be added without editing
 * this union — the config + logo registration is the only required step.
 */
export type ProviderId = 'codex' | 'antigravity' | 'cursor' | 'custom' | (string & {});

export interface Provider {
  id: ProviderId;
  name: string;
  /** Cooldown window applied when a rate limit is recorded. */
  cooldownDays: number;
}

export interface ServiceTracker {
  id: string;
  email: string;
  provider: Provider;
  /** Cooldown window for this tracker, in days. */
  cooldownDays: number;
  /** When the user reported hitting the rate limit. Null when no cooldown active. */
  lastLimitHitAt: string | null;
  /** When the cooldown ends. Null when no cooldown active. */
  restoreAt: string | null;
  /** Authoritative status from the backend. Never computed on the frontend. */
  status: TrackerStatus;
  /** Authoritative remaining seconds from the backend response. */
  remainingSeconds: number;
  /** Authoritative progress percentage from the backend response. */
  progressPercentage: number;
}

export interface GmailAccount {
  id: string;
  email: string;
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
  trackers: ServiceTracker[];
}

export interface NewGmailInput {
  email: string;
  providerSlugs: string[];
}

export interface NewManualInput {
  providerName: string;
  email: string;
  duration: number;
}

export interface StatItem {
  id: string;
  label: string;
  value: number;
  icon: LucideIcon;
  status: TrackerStatus | 'total';
  description: string;
}

/** Filter options for the account list. */
export type AccountFilter = 'all' | 'ready' | 'cooling' | 'codex-ready' | 'antigravity-ready' | 'cursor-ready';

/** Sort options for the account list. */
export type AccountSort =
  | 'ready-first'
  | 'ending-soon'
  | 'newest'
  | 'oldest'
  | 'alphabetical';
