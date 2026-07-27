'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useNetworkStatus } from '@/lib/offline/useNetworkStatus';
import { getPendingCount } from '@/lib/offline/syncQueue';

interface NetworkSyncContextType {
  isOnline: boolean;
  pendingCount: number;
}

const NetworkSyncContext = createContext<NetworkSyncContextType>({
  isOnline: true,
  pendingCount: 0,
});

export function useNetworkSync() {
  return useContext(NetworkSyncContext);
}

export function NetworkSyncProvider({ children }: { children: React.ReactNode }) {
  const { isOnline } = useNetworkStatus();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    let mounted = true;
    
    // Poll the queue count every 2 seconds to keep the UI up to date
    const interval = setInterval(async () => {
      try {
        const count = await getPendingCount();
        if (mounted) {
          setPendingCount(count);
        }
      } catch (err) {
        // ignore errors from IndexedDB when polling
      }
    }, 2000);

    // Initial fetch
    getPendingCount().then(count => {
      if (mounted) setPendingCount(count);
    }).catch(() => {});

    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <NetworkSyncContext.Provider value={{ isOnline, pendingCount }}>
      {children}
    </NetworkSyncContext.Provider>
  );
}
