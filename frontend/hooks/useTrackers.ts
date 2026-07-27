'use client';

import { useCallback } from 'react';
import { trackersApi } from '@/lib/api/trackers';
import { ApiError } from '@/lib/api/client';
import {
  getTracker,
  putTracker,
  toStoredTracker,
} from '@/lib/offline/db';
import { applyTrackerMutation } from '@/lib/offline/optimistic';
import { enqueue } from '@/lib/offline/syncQueue';
import { getNetworkConnected } from '@/lib/offline/networkPlatform';
import type { ServiceTracker } from '@/types';
import type { TrackerUpdatePayload } from '@/lib/offline/syncQueue';

interface UseTrackersResult {
  startCooldown: (id: string, lastLimitHitAt: string) => Promise<ServiceTracker>;
  editCooldown: (id: string, lastLimitHitAt: string) => Promise<ServiceTracker>;
  restart: (id: string) => Promise<ServiceTracker>;
  clear: (id: string) => Promise<ServiceTracker>;
  fetchOne: (id: string) => Promise<ServiceTracker>;
}

/**
 * Tracker mutation helpers — offline-first.
 *
 * Each mutation:
 * 1. Applies the change optimistically to IndexedDB
 * 2. If online, calls the API and writes the confirmed result back
 * 3. If offline, enqueues the mutation for later sync
 *
 * Returns the optimistic result so the caller can patch local state immediately.
 */
export function useTrackers(): UseTrackersResult {
  const mutate = useCallback(
    async (
      id: string,
      action: TrackerUpdatePayload['action'],
      lastLimitHitAt?: string
    ): Promise<ServiceTracker> => {
      // 1. Read current tracker from IndexedDB
      const stored = await getTracker(id);
      if (!stored) {
        // Fallback to API if tracker not in IndexedDB (shouldn't happen normally)
        const online = await getNetworkConnected();
        if (!online) throw new Error(`Tracker ${id} not found in local store`);
      }

      // Build the optimistic tracker state
      const base: ServiceTracker = stored
        ? {
            id: stored.id,
            email: stored.email,
            provider: stored.provider,
            cooldownDays: stored.cooldownDays,
            lastLimitHitAt: stored.lastLimitHitAt,
            restoreAt: stored.restoreAt,
            status: stored.status,
            remainingSeconds: stored.remainingSeconds,
            progressPercentage: stored.progressPercentage,
          }
        : await trackersApi.get(id);

      const optimistic = applyTrackerMutation(base, action, lastLimitHitAt);

      // 2. Write optimistic state to IndexedDB
      const accountId = stored?.accountId ?? '';
      await putTracker(
        toStoredTracker(optimistic, accountId, {
          dirty: true,
          clientUpdatedAt: Date.now(),
        })
      );

      // 3. API call or enqueue
      const online = await getNetworkConnected();
      if (online) {
        try {
          let serverTracker: ServiceTracker;
          switch (action) {
            case 'startCooldown':
              serverTracker = await trackersApi.startCooldown(id, lastLimitHitAt!);
              break;
            case 'editCooldown':
              serverTracker = await trackersApi.editCooldown(id, lastLimitHitAt!);
              break;
            case 'restart':
              serverTracker = await trackersApi.restart(id);
              break;
            case 'clear':
              serverTracker = await trackersApi.clear(id);
              break;
          }

          // Write server-confirmed state
          await putTracker(
            toStoredTracker(serverTracker, accountId, {
              dirty: false,
              tombstoned: false,
              clientUpdatedAt: Date.now(),
              serverUpdatedAt: null,
            })
          );

          return serverTracker;
        } catch (err) {
          if (err instanceof ApiError && err.code === 'network') {
            // Lost connectivity mid-request — enqueue
            const payload: TrackerUpdatePayload = { action };
            if (lastLimitHitAt) payload.lastLimitHitAt = lastLimitHitAt;

            await enqueue({
              entityType: 'tracker',
              entityId: id,
              operation: 'update',
              payload: { ...payload, accountId } as Record<string, unknown>,
              clientTimestamp: Date.now(),
            });

            return optimistic;
          }
          throw err;
        }
      } else {
        // Offline — enqueue
        const payload: TrackerUpdatePayload = { action };
        if (lastLimitHitAt) payload.lastLimitHitAt = lastLimitHitAt;

        await enqueue({
          entityType: 'tracker',
          entityId: id,
          operation: 'update',
          payload: { ...payload, accountId } as Record<string, unknown>,
          clientTimestamp: Date.now(),
        });

        return optimistic;
      }
    },
    []
  );

  const startCooldown = useCallback(
    (id: string, lastLimitHitAt: string) =>
      mutate(id, 'startCooldown', lastLimitHitAt),
    [mutate]
  );

  const editCooldown = useCallback(
    (id: string, lastLimitHitAt: string) =>
      mutate(id, 'editCooldown', lastLimitHitAt),
    [mutate]
  );

  const restart = useCallback(
    (id: string) => mutate(id, 'restart'),
    [mutate]
  );

  const clear = useCallback(
    (id: string) => mutate(id, 'clear'),
    [mutate]
  );

  const fetchOne = useCallback(async (id: string): Promise<ServiceTracker> => {
    // Try local first, then server
    const stored = await getTracker(id);
    if (stored) {
      const { _meta: _, accountId: __, ...tracker } = stored;
      return tracker;
    }
    return trackersApi.get(id);
  }, []);

  return { startCooldown, editCooldown, restart, clear, fetchOne };
}
