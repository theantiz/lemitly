'use client';

import { useCallback } from 'react';
import { trackersApi } from '@/lib/api/trackers';
import type { ServiceTracker } from '@/types';

interface UseTrackersResult {
  startCooldown: (id: string, lastLimitHitAt: string) => Promise<ServiceTracker>;
  editCooldown: (id: string, lastLimitHitAt: string) => Promise<ServiceTracker>;
  restart: (id: string) => Promise<ServiceTracker>;
  clear: (id: string) => Promise<ServiceTracker>;
  fetchOne: (id: string) => Promise<ServiceTracker>;
}

/**
 * Tracker mutation helpers. Each returns the updated tracker so the caller
 * can patch it into cached account state without reloading the whole list.
 */
export function useTrackers(): UseTrackersResult {
  const startCooldown = useCallback(
    (id: string, lastLimitHitAt: string) => trackersApi.startCooldown(id, lastLimitHitAt),
    []
  );
  const editCooldown = useCallback(
    (id: string, lastLimitHitAt: string) => trackersApi.editCooldown(id, lastLimitHitAt),
    []
  );
  const restart = useCallback((id: string) => trackersApi.restart(id), []);
  const clear = useCallback((id: string) => trackersApi.clear(id), []);
  const fetchOne = useCallback((id: string) => trackersApi.get(id), []);

  return { startCooldown, editCooldown, restart, clear, fetchOne };
}
