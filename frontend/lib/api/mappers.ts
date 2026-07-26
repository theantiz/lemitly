import type { ApiAccount, ApiTracker, ApiTrackerStatus } from '@/types/api';
import type { GmailAccount, Provider, ServiceTracker, TrackerStatus } from '@/types';
import { getProviderConfig } from '@/constants/providers';

/** Convert the backend's uppercase status to the frontend's lowercase union. */
export function mapStatus(status: ApiTrackerStatus): TrackerStatus {
  return status === 'COOLDOWN' ? 'cooling' : 'ready';
}

export function mapProvider(api: ApiTracker['provider']): Provider {
  const providerId = api.slug || api.id;
  const config = getProviderConfig(providerId);
  // Prefer the config (richer display name) but fall back to the API payload.
  return {
    id: (providerId as Provider['id']) ?? 'custom',
    name: config?.name ?? api.name,
    cooldownDays: api.cooldown_days,
  };
}

/** Map a single API tracker to the domain type used across the UI. */
export function mapTracker(api: ApiTracker, email = ''): ServiceTracker {
  return {
    id: String(api.id),
    email,
    provider: mapProvider(api.provider),
    cooldownDays: api.provider.cooldown_days,
    lastLimitHitAt: api.last_limit_hit_at,
    restoreAt: api.restore_at,
    status: mapStatus(api.status),
    remainingSeconds: api.remaining_seconds,
    progressPercentage: api.progress_percentage,
  };
}

export function mapAccount(api: ApiAccount): GmailAccount {
  return {
    id: String(api.id),
    email: api.email,
    nickname: api.nickname,
    createdAt: api.created_at,
    updatedAt: api.updated_at,
    trackers: api.trackers.map((tracker) => mapTracker(tracker, api.email)),
  };
}
