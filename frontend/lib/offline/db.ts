import type { GmailAccount, ServiceTracker } from '@/types';
import {
  createDefaultMeta,
  type LocalEntityMeta,
  type OfflineGmailAccount,
  type OfflineServiceTracker,
  type StoredAccount,
  type StoredTracker,
  type SyncQueueItem,
  type SyncQueueStatus,
} from './types';

export type {
  LocalEntityMeta,
  OfflineGmailAccount,
  OfflineServiceTracker,
  StoredAccount,
  StoredTracker,
  SyncEntityType,
  SyncOperation,
  SyncQueueItem,
  SyncQueueStatus,
} from './types';
export { createDefaultMeta } from './types';

const DB_NAME = 'lemitly-offline';
const DB_VERSION = 1;

export const OFFLINE_STORES = {
  accounts: 'accounts',
  trackers: 'trackers',
  syncQueue: 'sync_queue',
} as const;

type StoreName = (typeof OFFLINE_STORES)[keyof typeof OFFLINE_STORES];

let dbPromise: Promise<IDBDatabase> | null = null;

function assertIndexedDB(): void {
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB is not available in this environment');
  }
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

/** Open (or reuse) the singleton offline database connection. */
export function openOfflineDb(): Promise<IDBDatabase> {
  assertIndexedDB();

  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        dbPromise = null;
        reject(request.error ?? new Error(`Failed to open ${DB_NAME}`));
      };

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;

        if (!db.objectStoreNames.contains(OFFLINE_STORES.accounts)) {
          const accounts = db.createObjectStore(OFFLINE_STORES.accounts, { keyPath: 'id' });
          accounts.createIndex('email', 'email', { unique: false });
          accounts.createIndex('tombstoned', '_meta.tombstoned', { unique: false });
        }

        if (!db.objectStoreNames.contains(OFFLINE_STORES.trackers)) {
          const trackers = db.createObjectStore(OFFLINE_STORES.trackers, { keyPath: 'id' });
          trackers.createIndex('accountId', 'accountId', { unique: false });
          trackers.createIndex('tombstoned', '_meta.tombstoned', { unique: false });
        }

        if (!db.objectStoreNames.contains(OFFLINE_STORES.syncQueue)) {
          const queue = db.createObjectStore(OFFLINE_STORES.syncQueue, { keyPath: 'id' });
          queue.createIndex('status', 'status', { unique: false });
          queue.createIndex('entityId', 'entityId', { unique: false });
          queue.createIndex('createdAt', 'createdAt', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
    });
  }

  return dbPromise;
}

/** Close the cached connection (mainly for tests). */
export function closeOfflineDb(): void {
  dbPromise?.then((db) => db.close()).catch(() => undefined);
  dbPromise = null;
}

async function withStore<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | void> {
  const db = await openOfflineDb();
  const tx = db.transaction(storeName, mode);
  const store = tx.objectStore(storeName);
  const request = fn(store);
  if (request) {
    const result = await requestToPromise(request);
    await transactionDone(tx);
    return result;
  }
  await transactionDone(tx);
}

async function getAllFromStore<T>(storeName: StoreName): Promise<T[]> {
  const db = await openOfflineDb();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  const result = await requestToPromise(store.getAll());
  await transactionDone(tx);
  return result as T[];
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export function toStoredAccount(
  account: Omit<GmailAccount, 'trackers'>,
  meta?: Partial<LocalEntityMeta>
): StoredAccount {
  return {
    id: account.id,
    email: account.email,
    nickname: account.nickname,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
    _meta: createDefaultMeta(meta),
  };
}

export async function getAccount(id: string): Promise<StoredAccount | undefined> {
  return (await withStore(OFFLINE_STORES.accounts, 'readonly', (store) => store.get(id))) as
    | StoredAccount
    | undefined;
}

export async function getAllAccounts(includeTombstoned = false): Promise<StoredAccount[]> {
  const accounts = await getAllFromStore<StoredAccount>(OFFLINE_STORES.accounts);
  if (includeTombstoned) return accounts;
  return accounts.filter((account) => !account._meta.tombstoned);
}

export async function putAccount(account: StoredAccount): Promise<void> {
  await withStore(OFFLINE_STORES.accounts, 'readwrite', (store) => store.put(account));
}

export async function putAccounts(accounts: StoredAccount[]): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(OFFLINE_STORES.accounts, 'readwrite');
  const store = tx.objectStore(OFFLINE_STORES.accounts);
  for (const account of accounts) {
    store.put(account);
  }
  await transactionDone(tx);
}

export async function deleteAccountRecord(id: string): Promise<void> {
  await withStore(OFFLINE_STORES.accounts, 'readwrite', (store) => store.delete(id));
}

/** Hard-delete an account and all of its trackers from IndexedDB. */
export async function purgeAccountLocally(accountId: string): Promise<void> {
  const trackers = await getTrackersByAccount(accountId, true);
  for (const tracker of trackers) {
    await deleteTrackerRecord(tracker.id);
  }
  await deleteAccountRecord(accountId);
}

export async function tombstoneAccount(id: string): Promise<StoredAccount | undefined> {
  const existing = await getAccount(id);
  if (!existing) return undefined;

  const updated: StoredAccount = {
    ...existing,
    _meta: {
      ...existing._meta,
      tombstoned: true,
      dirty: true,
      clientUpdatedAt: Date.now(),
    },
  };
  await putAccount(updated);
  return updated;
}

// ---------------------------------------------------------------------------
// Trackers
// ---------------------------------------------------------------------------

export function toStoredTracker(
  tracker: ServiceTracker,
  accountId: string,
  meta?: Partial<LocalEntityMeta>
): StoredTracker {
  return {
    ...tracker,
    accountId,
    _meta: createDefaultMeta(meta),
  };
}

export async function getTracker(id: string): Promise<StoredTracker | undefined> {
  return (await withStore(OFFLINE_STORES.trackers, 'readonly', (store) => store.get(id))) as
    | StoredTracker
    | undefined;
}

export async function getTrackersByAccount(
  accountId: string,
  includeTombstoned = false
): Promise<StoredTracker[]> {
  const db = await openOfflineDb();
  const tx = db.transaction(OFFLINE_STORES.trackers, 'readonly');
  const store = tx.objectStore(OFFLINE_STORES.trackers);
  const index = store.index('accountId');
  const trackers = (await requestToPromise(index.getAll(accountId))) as StoredTracker[];
  await transactionDone(tx);
  if (includeTombstoned) return trackers;
  return trackers.filter((tracker) => !tracker._meta.tombstoned);
}

export async function getAllTrackers(includeTombstoned = false): Promise<StoredTracker[]> {
  const trackers = await getAllFromStore<StoredTracker>(OFFLINE_STORES.trackers);
  if (includeTombstoned) return trackers;
  return trackers.filter((tracker) => !tracker._meta.tombstoned);
}

export async function putTracker(tracker: StoredTracker): Promise<void> {
  await withStore(OFFLINE_STORES.trackers, 'readwrite', (store) => store.put(tracker));
}

export async function putTrackers(trackers: StoredTracker[]): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(OFFLINE_STORES.trackers, 'readwrite');
  const store = tx.objectStore(OFFLINE_STORES.trackers);
  for (const tracker of trackers) {
    store.put(tracker);
  }
  await transactionDone(tx);
}

export async function deleteTrackerRecord(id: string): Promise<void> {
  await withStore(OFFLINE_STORES.trackers, 'readwrite', (store) => store.delete(id));
}

export async function tombstoneTracker(id: string): Promise<StoredTracker | undefined> {
  const existing = await getTracker(id);
  if (!existing) return undefined;

  const updated: StoredTracker = {
    ...existing,
    _meta: {
      ...existing._meta,
      tombstoned: true,
      dirty: true,
      clientUpdatedAt: Date.now(),
    },
  };
  await putTracker(updated);
  return updated;
}

/** Reassemble domain accounts from normalized store rows. */
export async function getAccountsWithTrackers(
  includeTombstoned = false
): Promise<GmailAccount[]> {
  const [accounts, trackers] = await Promise.all([
    getAllAccounts(includeTombstoned),
    getAllTrackers(includeTombstoned),
  ]);

  const trackersByAccount = new Map<string, ServiceTracker[]>();
  for (const tracker of trackers) {
    const { _meta: _ignored, accountId, ...serviceTracker } = tracker;
    const list = trackersByAccount.get(accountId) ?? [];
    list.push(serviceTracker);
    trackersByAccount.set(accountId, list);
  }

  return accounts.map((account) => {
    const { _meta: _ignored, ...rest } = account;
    return {
      ...rest,
      trackers: trackersByAccount.get(account.id) ?? [],
    };
  });
}

/**
 * Like getAccountsWithTrackers but surfaces `_meta` as the `offline` property
 * on both accounts and their trackers, so the UI can show sync/tombstone state.
 */
export async function getOfflineAccountsWithTrackers(
  includeTombstoned = false
): Promise<OfflineGmailAccount[]> {
  const [accounts, trackers] = await Promise.all([
    getAllAccounts(includeTombstoned),
    getAllTrackers(includeTombstoned),
  ]);

  const trackersByAccount = new Map<string, OfflineServiceTracker[]>();
  for (const tracker of trackers) {
    const { _meta, accountId, ...serviceTracker } = tracker;
    const list = trackersByAccount.get(accountId) ?? [];
    list.push({
      ...serviceTracker,
      offline: { tombstoned: _meta.tombstoned, dirty: _meta.dirty },
    });
    trackersByAccount.set(accountId, list);
  }

  return accounts.map((account) => {
    const { _meta, ...rest } = account;
    return {
      ...rest,
      trackers: trackersByAccount.get(account.id) ?? [],
      offline: { tombstoned: _meta.tombstoned, dirty: _meta.dirty },
    };
  });
}

// ---------------------------------------------------------------------------
// Sync queue
// ---------------------------------------------------------------------------

export type SyncQueueInsert = Omit<
  SyncQueueItem,
  'status' | 'createdAt' | 'retryCount' | 'lastAttemptAt' | 'errorMessage'
> & {
  retryCount?: number;
  status?: SyncQueueStatus;
  createdAt?: number;
};

export async function getAllSyncQueueItems(): Promise<SyncQueueItem[]> {
  return getAllFromStore<SyncQueueItem>(OFFLINE_STORES.syncQueue);
}

export async function addSyncQueueItem(item: SyncQueueInsert): Promise<SyncQueueItem> {
  const record: SyncQueueItem = {
    ...item,
    retryCount: item.retryCount ?? 0,
    status: item.status ?? 'pending',
    createdAt: item.createdAt ?? Date.now(),
  };
  await withStore(OFFLINE_STORES.syncQueue, 'readwrite', (store) => store.put(record));
  return record;
}

export async function getSyncQueueItem(id: string): Promise<SyncQueueItem | undefined> {
  return (await withStore(OFFLINE_STORES.syncQueue, 'readonly', (store) => store.get(id))) as
    | SyncQueueItem
    | undefined;
}

/** Pending and failed items in enqueue order (oldest first). */
export async function getSyncQueue(
  statuses: SyncQueueStatus[] = ['pending', 'failed', 'syncing']
): Promise<SyncQueueItem[]> {
  const items = await getAllFromStore<SyncQueueItem>(OFFLINE_STORES.syncQueue);
  return items
    .filter((item) => statuses.includes(item.status))
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function updateSyncQueueItem(
  id: string,
  patch: Partial<Omit<SyncQueueItem, 'id'>>
): Promise<SyncQueueItem | undefined> {
  const existing = await getSyncQueueItem(id);
  if (!existing) return undefined;

  const updated: SyncQueueItem = { ...existing, ...patch };
  await withStore(OFFLINE_STORES.syncQueue, 'readwrite', (store) => store.put(updated));
  return updated;
}

export async function removeSyncQueueItem(id: string): Promise<void> {
  await withStore(OFFLINE_STORES.syncQueue, 'readwrite', (store) => store.delete(id));
}

export async function clearSyncQueue(): Promise<void> {
  const db = await openOfflineDb();
  const tx = db.transaction(OFFLINE_STORES.syncQueue, 'readwrite');
  const store = tx.objectStore(OFFLINE_STORES.syncQueue);
  store.clear();
  await transactionDone(tx);
}

/** Wipe all offline data (accounts, trackers, and queue). */
export async function clearOfflineDb(): Promise<void> {
  const db = await openOfflineDb();
  const storeNames = [
    OFFLINE_STORES.accounts,
    OFFLINE_STORES.trackers,
    OFFLINE_STORES.syncQueue,
  ] as const;

  for (const storeName of storeNames) {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    await transactionDone(tx);
  }
}
