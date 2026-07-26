import { api } from './client';
import { mapTracker } from './mappers';
import type {
  ApiEditCooldownRequest,
  ApiStartCooldownRequest,
  ApiTracker,
} from '@/types/api';
import type { ServiceTracker } from '@/types';

export const trackersApi = {
  /** List all trackers. */
  list() {
    return api.get<ApiTracker[]>('/trackers').then((data) => data.map((t) => mapTracker(t)));
  },

  /** Fetch a single tracker by id. */
  get(id: string) {
    return api.get<ApiTracker>(`/trackers/${id}`).then(mapTracker);
  },

  /** Start a cooldown for a tracker. */
  startCooldown(id: string, lastLimitHitAt: string) {
    return api
      .post<ApiTracker>(
        `/trackers/${id}/start-cooldown`,
        { last_limit_hit_at: lastLimitHitAt } satisfies ApiStartCooldownRequest
      )
      .then(mapTracker);
  },

  /** Edit an existing cooldown's start time. */
  editCooldown(id: string, lastLimitHitAt: string) {
    return api
      .put<ApiTracker>(
        `/trackers/${id}/edit-cooldown`,
        { last_limit_hit_at: lastLimitHitAt } satisfies ApiEditCooldownRequest
      )
      .then(mapTracker);
  },

  /** Restart the cooldown from the current time. */
  restart(id: string) {
    return api.post<ApiTracker>(`/trackers/${id}/restart`).then(mapTracker);
  },

  /** Clear the cooldown and mark the tracker Ready. */
  clear(id: string) {
    return api.post<ApiTracker>(`/trackers/${id}/clear`).then(mapTracker);
  },
};

export type { ServiceTracker };
