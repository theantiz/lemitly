import type { GmailAccount } from '@/types';
import {
  deleteTrackerRecord,
  getAllAccounts,
  getTrackersByAccount,
  purgeAccountLocally,
  putAccount,
  putTracker,
  toStoredAccount,
  toStoredTracker,
} from './db';

/** Write a clean server account (and nested trackers) into IndexedDB. */
export async function persistAccountFromServer(account: GmailAccount): Promise<void> {
  await putAccount(
    toStoredAccount(account, {
      dirty: false,
      tombstoned: false,
      clientUpdatedAt: Date.now(),
      serverUpdatedAt: account.updatedAt,
    })
  );

  const existingTrackers = await getTrackersByAccount(account.id, true);
  const serverTrackerIds = new Set(account.trackers.map((tracker) => tracker.id));

  for (const tracker of account.trackers) {
    await putTracker(
      toStoredTracker(tracker, account.id, {
        dirty: false,
        tombstoned: false,
        clientUpdatedAt: Date.now(),
        serverUpdatedAt: account.updatedAt,
      })
    );
  }

  for (const tracker of existingTrackers) {
    if (!serverTrackerIds.has(tracker.id) && !tracker._meta.dirty) {
      await deleteTrackerRecord(tracker.id);
    }
  }
}

/**
 * Merge a server snapshot into IndexedDB without clobbering dirty local rows.
 * Server timestamps win when the local copy is clean.
 */
export async function reconcileAccountsFromServer(
  serverAccounts: GmailAccount[]
): Promise<void> {
  const localAccounts = await getAllAccounts(true);
  const localById = new Map(localAccounts.map((account) => [account.id, account]));
  const serverIds = new Set(serverAccounts.map((account) => account.id));

  for (const serverAccount of serverAccounts) {
    const local = localById.get(serverAccount.id);
    if (local?._meta.dirty) continue;
    await persistAccountFromServer(serverAccount);
  }

  for (const local of localAccounts) {
    if (serverIds.has(local.id)) continue;
    if (local._meta.dirty) continue;
    await purgeAccountLocally(local.id);
  }
}

/** Replace the full local cache with a server snapshot (initial hydration). */
export async function hydrateFromServer(serverAccounts: GmailAccount[]): Promise<void> {
  for (const account of serverAccounts) {
    await persistAccountFromServer(account);
  }
}
