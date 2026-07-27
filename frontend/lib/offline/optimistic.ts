import { addDays } from 'date-fns';
import { getProviderConfig } from '@/constants/providers';
import type { GmailAccount, NewGmailInput, ServiceTracker } from '@/types';
import type { TrackerUpdatePayload } from './syncQueue';

export function createLocalId(prefix: string): string {
  return `local-${prefix}-${crypto.randomUUID()}`;
}

export function buildOptimisticAccount(
  input: NewGmailInput,
  clientId: string
): GmailAccount {
  const now = new Date().toISOString();

  const trackers: ServiceTracker[] = input.providerSlugs.map((slug) =>
    buildOptimisticTracker(slug, input.email, createLocalId('tracker'))
  );

  return {
    id: clientId,
    email: input.email,
    nickname: null,
    createdAt: now,
    updatedAt: now,
    trackers,
  };
}

export function buildOptimisticTracker(
  slug: string,
  email: string,
  trackerId = createLocalId('tracker')
): ServiceTracker {
  const config = getProviderConfig(slug);
  const cooldownDays = config?.cooldownDays ?? 30;

  return {
    id: trackerId,
    email,
    provider: {
      id: slug,
      name: config?.name ?? slug,
      cooldownDays,
    },
    cooldownDays,
    lastLimitHitAt: null,
    restoreAt: null,
    status: 'ready',
    remainingSeconds: 0,
    progressPercentage: 0,
  };
}

export function applyTrackerMutation(
  tracker: ServiceTracker,
  action: TrackerUpdatePayload['action'],
  lastLimitHitAt?: string
): ServiceTracker {
  switch (action) {
    case 'startCooldown':
    case 'editCooldown': {
      const hitAt = lastLimitHitAt ?? new Date().toISOString();
      const restoreAt = addDays(new Date(hitAt), tracker.cooldownDays).toISOString();
      const remainingSeconds = Math.max(
        0,
        Math.floor((new Date(restoreAt).getTime() - Date.now()) / 1000)
      );
      return {
        ...tracker,
        lastLimitHitAt: hitAt,
        restoreAt,
        status: 'cooling',
        remainingSeconds,
        progressPercentage: 0,
      };
    }
    case 'restart': {
      const hitAt = new Date().toISOString();
      const restoreAt = addDays(new Date(hitAt), tracker.cooldownDays).toISOString();
      const remainingSeconds = Math.max(
        0,
        Math.floor((new Date(restoreAt).getTime() - Date.now()) / 1000)
      );
      return {
        ...tracker,
        lastLimitHitAt: hitAt,
        restoreAt,
        status: 'cooling',
        remainingSeconds,
        progressPercentage: 0,
      };
    }
    case 'clear':
      return {
        ...tracker,
        lastLimitHitAt: null,
        restoreAt: null,
        status: 'ready',
        remainingSeconds: 0,
        progressPercentage: 0,
      };
    default:
      return tracker;
  }
}

export function buildConnectorUpdateAccount(
  account: GmailAccount,
  providerSlugs: string[]
): GmailAccount {
  const existingBySlug = new Map(account.trackers.map((tracker) => [tracker.provider.id, tracker]));
  const trackers = providerSlugs.map((slug) => {
    const existing = existingBySlug.get(slug);
    if (existing) return existing;
    return buildOptimisticTracker(slug, account.email);
  });

  return {
    ...account,
    updatedAt: new Date().toISOString(),
    trackers,
  };
}
