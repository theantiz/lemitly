import type { GmailAccount, ServiceTracker } from '@/types';

/** Metadata attached to every locally persisted entity. */
export interface LocalEntityMeta {
  /** Soft-delete pending server confirmation. */
  tombstoned: boolean;
  /** True when local changes have not been synced to the server. */
  dirty: boolean;
  /** Client-side write timestamp (ms) for last-write-wins. */
  clientUpdatedAt: number;
  /** Server `updated_at` from the last successful sync. */
  serverUpdatedAt: string | null;
}

export interface StoredAccount extends Omit<GmailAccount, 'trackers'> {
  _meta: LocalEntityMeta;
}

export interface StoredTracker extends ServiceTracker {
  accountId: string;
  _meta: LocalEntityMeta;
}

export type SyncEntityType = 'account' | 'tracker';

export type SyncOperation = 'create' | 'update' | 'delete';

export type SyncQueueStatus =
  | 'pending'
  | 'syncing'
  | 'synced'
  | 'failed'
  | 'conflict';

export interface SyncQueueItem {
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  operation: SyncOperation;
  payload: Record<string, unknown>;
  clientTimestamp: number;
  retryCount: number;
  status: SyncQueueStatus;
  /** Monotonic enqueue time (ms) used to preserve mutation order on replay. */
  createdAt: number;
  lastAttemptAt?: number;
  errorMessage?: string;
}

export function createDefaultMeta(
  overrides: Partial<LocalEntityMeta> = {}
): LocalEntityMeta {
  return {
    tombstoned: false,
    dirty: false,
    clientUpdatedAt: Date.now(),
    serverUpdatedAt: null,
    ...overrides,
  };
}

/** Offline sync state surfaced to the UI layer. */
export interface OfflineEntityState {
  tombstoned: boolean;
  dirty: boolean;
}

export type OfflineGmailAccount = Omit<GmailAccount, 'trackers'> & {
  trackers: OfflineServiceTracker[];
  offline?: OfflineEntityState;
};

export type OfflineServiceTracker = ServiceTracker & {
  offline?: OfflineEntityState;
};
