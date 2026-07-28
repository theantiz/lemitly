'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { accountsApi } from '@/lib/api/accounts';
import { ApiError, describeError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth/useAuth';
import {
  deleteTrackerRecord,
  getOfflineAccountsWithTrackers,
  putAccount,
  putTracker,
  toStoredAccount,
  toStoredTracker,
  tombstoneAccount,
  tombstoneTracker,
  getTrackersByAccount,
  type OfflineGmailAccount,
} from '@/lib/offline/db';
import { reconcileAccountsFromServer, hydrateFromServer } from '@/lib/offline/reconcile';
import {
  buildOptimisticAccount,
  buildConnectorUpdateAccount,
  createLocalId,
} from '@/lib/offline/optimistic';
import { enqueue } from '@/lib/offline/syncQueue';
import { getNetworkConnected } from '@/lib/offline/networkPlatform';
import type { GmailAccount, NewGmailInput, ServiceTracker } from '@/types';

interface UseAccountsResult {
  accounts: OfflineGmailAccount[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addAccount: (input: NewGmailInput) => Promise<GmailAccount>;
  updateAccountConnectors: (id: string, providerSlugs: string[]) => Promise<GmailAccount>;
  deleteAccount: (id: string) => Promise<void>;
  /** Replace a single tracker within the cached accounts. */
  upsertTracker: (trackerId: string, updater: (t: ServiceTracker) => ServiceTracker) => void;
}

function withoutHiddenConnectorTrackers(
  accounts: OfflineGmailAccount[]
): OfflineGmailAccount[] {
  return accounts.map((account) => {
    if (account.offline?.tombstoned) return account;
    return {
      ...account,
      trackers: account.trackers.filter((tracker) => !tracker.offline?.tombstoned),
    };
  });
}

async function deleteTrackersNotIn(accountId: string, trackerIds: Set<string>): Promise<void> {
  const localTrackers = await getTrackersByAccount(accountId, true);
  for (const tracker of localTrackers) {
    if (!trackerIds.has(tracker.id)) {
      await deleteTrackerRecord(tracker.id);
    }
  }
}

export function useAccounts(): UseAccountsResult {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [accounts, setAccounts] = useState<OfflineGmailAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hydratedRef = useRef(false);

  /** Reload accounts from IndexedDB into React state. */
  const reloadFromLocal = useCallback(async () => {
    // includeTombstoned = true so UI can show "pending delete" state
    const local = await getOfflineAccountsWithTrackers(true);
    const visible = withoutHiddenConnectorTrackers(local);
    setAccounts(visible);
    return visible;
  }, []);

  /**
   * Full refresh: read local first (instant), then fetch server in background.
   * First load hydrates IndexedDB from server; subsequent loads reconcile.
   */
  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      // 1. Serve from IndexedDB immediately
      await reloadFromLocal();

      // 2. Fetch server in background and reconcile
      try {
        const serverAccounts = await accountsApi.list();

        if (!hydratedRef.current) {
          await hydrateFromServer(serverAccounts);
          hydratedRef.current = true;
        } else {
          await reconcileAccountsFromServer(serverAccounts);
        }

        // Reload from IndexedDB to pick up reconciled state
        await reloadFromLocal();
      } catch (err) {
        if (err instanceof ApiError && err.code === 'network') {
          // Already serving from local, nothing more to do
        } else if (err instanceof ApiError && err.status === 401) {
          // Interceptor already attempted one refresh — session is truly expired
          setError('Session expired. Please log in again.');
        } else {
          console.warn('[useAccounts] Background sync error:', err);
        }
      }
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [reloadFromLocal]);

  // Gate on auth readiness; also re-fetches when isAuthenticated transitions false → true
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;
    void refresh();
  }, [isAuthenticated, authLoading, refresh]);

  const addAccount = useCallback(
    async (input: NewGmailInput): Promise<GmailAccount> => {
      const clientId = createLocalId('account');
      const optimistic = buildOptimisticAccount(input, clientId);

      // 1. Write to IndexedDB immediately (optimistic)
      await putAccount(
        toStoredAccount(optimistic, { dirty: true, clientUpdatedAt: Date.now() })
      );
      for (const tracker of optimistic.trackers) {
        await putTracker(
          toStoredTracker(tracker, clientId, { dirty: true, clientUpdatedAt: Date.now() })
        );
      }

      // 2. Update React state from IndexedDB
      await reloadFromLocal();

      // 3. If online, call API directly; if offline, enqueue
      const online = await getNetworkConnected();
      if (online) {
        try {
          const created = await accountsApi.create({
            email: input.email,
            provider_slugs: input.providerSlugs,
          });

          // Update IndexedDB with server-confirmed data
          await putAccount(
            toStoredAccount(created, {
              dirty: false,
              clientUpdatedAt: Date.now(),
              serverUpdatedAt: created.updatedAt,
            })
          );
          for (const tracker of created.trackers) {
            await putTracker(
              toStoredTracker(tracker, created.id, {
                dirty: false,
                clientUpdatedAt: Date.now(),
                serverUpdatedAt: created.updatedAt,
              })
            );
          }

          // Clean up the local-id entries if the server gave a different id
          if (created.id !== clientId) {
            const { purgeAccountLocally } = await import('@/lib/offline/db');
            await purgeAccountLocally(clientId);
          }

          await reloadFromLocal();
          return created;
        } catch (err) {
          if (err instanceof ApiError && err.code === 'network') {
            // Lost connectivity mid-request — enqueue instead
            await enqueue({
              entityType: 'account',
              entityId: clientId,
              operation: 'create',
              payload: { email: input.email, provider_slugs: input.providerSlugs },
              clientTimestamp: Date.now(),
            });
          } else {
            throw err;
          }
        }
      } else {
        await enqueue({
          entityType: 'account',
          entityId: clientId,
          operation: 'create',
          payload: { email: input.email, provider_slugs: input.providerSlugs },
          clientTimestamp: Date.now(),
        });
      }

      return optimistic;
    },
    [reloadFromLocal]
  );

  const updateAccountConnectors = useCallback(
    async (id: string, providerSlugs: string[]): Promise<GmailAccount> => {
      // Find current account from state
      const current = accounts.find((a) => a.id === id);
      if (!current) throw new Error(`Account ${id} not found`);

      const optimistic = buildConnectorUpdateAccount(current, providerSlugs);

      // 1. Write optimistic update to IndexedDB
      await putAccount(
        toStoredAccount(optimistic, { dirty: true, clientUpdatedAt: Date.now() })
      );
      for (const tracker of optimistic.trackers) {
        await putTracker(
          toStoredTracker(tracker, id, { dirty: true, clientUpdatedAt: Date.now() })
        );
      }

      // Remove trackers that are no longer in the provider list
      const currentTrackers = await getTrackersByAccount(id, true);
      const newTrackerIds = new Set(optimistic.trackers.map((t) => t.id));
      for (const t of currentTrackers) {
        if (!newTrackerIds.has(t.id)) {
          await tombstoneTracker(t.id);
        }
      }

      await reloadFromLocal();

      // 2. API call or enqueue
      const online = await getNetworkConnected();
      if (online) {
        try {
          const updated = await accountsApi.update(id, {
            provider_slugs: providerSlugs,
          });
          await putAccount(
            toStoredAccount(updated, {
              dirty: false,
              clientUpdatedAt: Date.now(),
              serverUpdatedAt: updated.updatedAt,
            })
          );
          for (const tracker of updated.trackers) {
            await putTracker(
              toStoredTracker(tracker, updated.id, {
                dirty: false,
                clientUpdatedAt: Date.now(),
                serverUpdatedAt: updated.updatedAt,
              })
            );
          }
          await deleteTrackersNotIn(
            updated.id,
            new Set(updated.trackers.map((tracker) => tracker.id))
          );
          await reloadFromLocal();
          return updated;
        } catch (err) {
          if (err instanceof ApiError && err.code === 'network') {
            await enqueue({
              entityType: 'account',
              entityId: id,
              operation: 'update',
              payload: { provider_slugs: providerSlugs },
              clientTimestamp: Date.now(),
            });
          } else {
            throw err;
          }
        }
      } else {
        await enqueue({
          entityType: 'account',
          entityId: id,
          operation: 'update',
          payload: { provider_slugs: providerSlugs },
          clientTimestamp: Date.now(),
        });
      }

      return optimistic;
    },
    [accounts, reloadFromLocal]
  );

  const deleteAccount = useCallback(
    async (id: string): Promise<void> => {
      // 1. Tombstone locally (don't hard-delete until sync confirms)
      await tombstoneAccount(id);

      // Also tombstone all trackers belonging to this account
      const trackers = await getTrackersByAccount(id, true);
      for (const tracker of trackers) {
        await tombstoneTracker(tracker.id);
      }

      await reloadFromLocal();

      // 2. API call or enqueue
      const online = await getNetworkConnected();
      if (online) {
        try {
          await accountsApi.remove(id);
          // Server confirmed — now hard-delete locally
          const { purgeAccountLocally } = await import('@/lib/offline/db');
          await purgeAccountLocally(id);
          await reloadFromLocal();
        } catch (err) {
          if (err instanceof ApiError && err.code === 'network') {
            await enqueue({
              entityType: 'account',
              entityId: id,
              operation: 'delete',
              payload: {},
              clientTimestamp: Date.now(),
            });
          } else if (err instanceof ApiError && err.status === 404) {
            // Already deleted on server — just purge locally
            const { purgeAccountLocally } = await import('@/lib/offline/db');
            await purgeAccountLocally(id);
            await reloadFromLocal();
          } else {
            throw err;
          }
        }
      } else {
        await enqueue({
          entityType: 'account',
          entityId: id,
          operation: 'delete',
          payload: {},
          clientTimestamp: Date.now(),
        });
      }
    },
    [reloadFromLocal]
  );

  const upsertTracker = useCallback(
    (trackerId: string, updater: (t: ServiceTracker) => ServiceTracker) => {
      setAccounts((prev) =>
        prev.map((account) => ({
          ...account,
          trackers: account.trackers.map((t) => {
            if (t.id !== trackerId) return t;
            const next = updater(t);
            return {
              ...next,
              email: next.email || t.email,
            };
          }),
        }))
      );
    },
    []
  );

  return {
    accounts,
    loading,
    error,
    refresh,
    addAccount,
    updateAccountConnectors,
    deleteAccount,
    upsertTracker,
  };
}
