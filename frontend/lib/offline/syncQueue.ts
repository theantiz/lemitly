import { accountsApi } from '@/lib/api/accounts';
import { ApiError } from '@/lib/api/client';
import { trackersApi } from '@/lib/api/trackers';
import { describeError } from '@/lib/api/client';
import {
  addSyncQueueItem,
  clearSyncQueue,
  deleteTrackerRecord,
  getAccount,
  getSyncQueue,
  getTracker,
  getTrackersByAccount,
  getAllSyncQueueItems,
  purgeAccountLocally,
  putAccount,
  putTracker,
  removeSyncQueueItem,
  toStoredAccount,
  toStoredTracker,
  updateSyncQueueItem,
  type SyncQueueInsert,
  type SyncQueueItem,
} from './db';

export const MAX_SYNC_RETRIES = 3;

export type AccountCreatePayload = {
  email: string;
  provider_slugs?: string[];
};

export type AccountUpdatePayload = {
  provider_slugs: string[];
};

export type TrackerUpdatePayload = {
  action: 'startCooldown' | 'editCooldown' | 'restart' | 'clear';
  lastLimitHitAt?: string;
};

export interface FlushResult {
  processed: number;
  succeeded: number;
  failed: number;
  skipped: number;
  conflicts: number;
}

export type EnqueueInput = Omit<SyncQueueInsert, 'id'> & { id?: string };

let flushInProgress: Promise<FlushResult> | null = null;

export async function enqueue(input: EnqueueInput): Promise<SyncQueueItem> {
  const id = input.id ?? crypto.randomUUID();
  return addSyncQueueItem({ ...input, id });
}

export async function clear(): Promise<void> {
  await clearSyncQueue();
}

export async function getPendingCount(): Promise<number> {
  const items = await getSyncQueue(['pending', 'failed', 'syncing']);
  return items.length;
}

/** Replay pending/failed queue items in enqueue order. */
export async function flush(): Promise<FlushResult> {
  if (flushInProgress) return flushInProgress;

  flushInProgress = doFlush().finally(() => {
    flushInProgress = null;
  });

  return flushInProgress;
}

async function doFlush(): Promise<FlushResult> {
  const result: FlushResult = {
    processed: 0,
    succeeded: 0,
    failed: 0,
    skipped: 0,
    conflicts: 0,
  };

  const items = await getSyncQueue(['pending', 'failed']);

  for (const item of items) {
    if (item.status === 'synced' || item.status === 'conflict') {
      result.skipped++;
      continue;
    }

    result.processed++;

    await updateSyncQueueItem(item.id, {
      status: 'syncing',
      lastAttemptAt: Date.now(),
    });

    try {
      await replayItem(item);
      await removeSyncQueueItem(item.id);
      result.succeeded++;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'network') {
        await updateSyncQueueItem(item.id, {
          status: 'pending',
          lastAttemptAt: Date.now(),
        });
        break;
      }

      const message = describeError(err);
      const retryCount = item.retryCount + 1;

      if (retryCount >= MAX_SYNC_RETRIES || isConflictError(err)) {
        await updateSyncQueueItem(item.id, {
          status: 'conflict',
          retryCount,
          errorMessage: message,
          lastAttemptAt: Date.now(),
        });
        result.conflicts++;
        continue;
      }

      await updateSyncQueueItem(item.id, {
        status: 'failed',
        retryCount,
        errorMessage: message,
        lastAttemptAt: Date.now(),
      });
      result.failed++;
    }
  }

  return result;
}

function isConflictError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 409 || err.status === 412);
}

async function replayItem(item: SyncQueueItem): Promise<void> {
  if (item.entityType === 'account') {
    await replayAccountItem(item);
    return;
  }

  await replayTrackerItem(item);
}

async function replayAccountItem(item: SyncQueueItem): Promise<void> {
  switch (item.operation) {
    case 'create': {
      const payload = item.payload as AccountCreatePayload;
      const created = await accountsApi.create(payload);
      await applyAccountSync(created.id, created, item.entityId);
      if (item.entityId !== created.id) {
        await remapAccountId(item.entityId, created.id);
      }
      return;
    }
    case 'update': {
      const payload = item.payload as AccountUpdatePayload;
      try {
        const updated = await accountsApi.update(item.entityId, payload);
        await applyAccountSync(updated.id, updated);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          await purgeAccountLocally(item.entityId);
          return;
        }
        throw err;
      }
      return;
    }
    case 'delete': {
      try {
        await accountsApi.remove(item.entityId);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          await purgeAccountLocally(item.entityId);
          return;
        }
        throw err;
      }
      await purgeAccountLocally(item.entityId);
      return;
    }
    default:
      throw new Error(`Unsupported account operation: ${item.operation}`);
  }
}

async function replayTrackerItem(item: SyncQueueItem): Promise<void> {
  if (item.operation === 'delete') {
    throw new Error('Tracker delete is not supported by the API');
  }

  if (item.operation !== 'update') {
    throw new Error(`Unsupported tracker operation: ${item.operation}`);
  }

  const payload = item.payload as TrackerUpdatePayload;
  let updated;

  switch (payload.action) {
    case 'startCooldown':
      updated = await trackersApi.startCooldown(item.entityId, payload.lastLimitHitAt!);
      break;
    case 'editCooldown':
      updated = await trackersApi.editCooldown(item.entityId, payload.lastLimitHitAt!);
      break;
    case 'restart':
      updated = await trackersApi.restart(item.entityId);
      break;
    case 'clear':
      updated = await trackersApi.clear(item.entityId);
      break;
    default:
      throw new Error(`Unsupported tracker action: ${(payload as TrackerUpdatePayload).action}`);
  }

  const existing = await getTracker(item.entityId);
  const accountId = existing?.accountId ?? (item.payload.accountId as string | undefined) ?? '';
  await putTracker(
    toStoredTracker(updated, accountId, {
      dirty: false,
      tombstoned: false,
      clientUpdatedAt: item.clientTimestamp,
      serverUpdatedAt: null,
    })
  );
}

async function applyAccountSync(
  serverId: string,
  account: Awaited<ReturnType<typeof accountsApi.create>>,
  previousLocalId?: string
): Promise<void> {
  if (previousLocalId && previousLocalId !== serverId) {
    await purgeAccountLocally(previousLocalId);
  }

  await putAccount(
    toStoredAccount(account, {
      dirty: false,
      tombstoned: false,
      clientUpdatedAt: Date.now(),
      serverUpdatedAt: account.updatedAt,
    })
  );

  for (const tracker of account.trackers) {
    await putTracker(
      toStoredTracker(tracker, serverId, {
        dirty: false,
        tombstoned: false,
        clientUpdatedAt: Date.now(),
        serverUpdatedAt: account.updatedAt,
      })
    );
  }

  await deleteTrackersNotIn(
    serverId,
    new Set(account.trackers.map((tracker) => tracker.id))
  );
}

async function remapAccountId(oldId: string, newId: string): Promise<void> {
  const account = await getAccount(oldId);
  if (account) {
    await purgeAccountLocally(oldId);
    await putAccount(
      toStoredAccount(
        { ...account, id: newId },
        { ...account._meta, dirty: false, serverUpdatedAt: account.updatedAt }
      )
    );
  }

  const trackers = await getTrackersByAccount(oldId, true);
  for (const tracker of trackers) {
    await putTracker({ ...tracker, accountId: newId });
  }

  const items = await getAllSyncQueueItems();
  for (const queueItem of items) {
    if (queueItem.entityType === 'account' && queueItem.entityId === oldId) {
      await updateSyncQueueItem(queueItem.id, { entityId: newId });
    }
    if (
      queueItem.entityType === 'tracker' &&
      typeof queueItem.payload.accountId === 'string' &&
      queueItem.payload.accountId === oldId
    ) {
      await updateSyncQueueItem(queueItem.id, {
        payload: { ...queueItem.payload, accountId: newId },
      });
    }
  }
}

async function deleteTrackersNotIn(accountId: string, trackerIds: Set<string>): Promise<void> {
  const localTrackers = await getTrackersByAccount(accountId, true);
  for (const tracker of localTrackers) {
    if (!trackerIds.has(tracker.id)) {
      await deleteTrackerRecord(tracker.id);
    }
  }
}
