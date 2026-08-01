import { useMemo } from 'react';
import type { GmailAccount, ServiceTracker } from '@/types';

export function useNextReady(accounts: GmailAccount[]) {
  return useMemo(() => {
    let nextReadyTracker: ServiceTracker | null = null;
    let nextReadyAccount: GmailAccount | null = null;
    let minRestoreTime = Infinity;

    for (const account of accounts) {
      for (const tracker of account.trackers) {
        if (tracker.status === 'cooling' && tracker.restoreAt) {
          const restoreTime = new Date(tracker.restoreAt).getTime();
          if (restoreTime < minRestoreTime) {
            minRestoreTime = restoreTime;
            nextReadyTracker = tracker;
            nextReadyAccount = account;
          }
        }
      }
    }

    return { nextReadyTracker, nextReadyAccount };
  }, [accounts]);
}
