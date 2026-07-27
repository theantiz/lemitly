'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getNetworkConnected, subscribeNetworkStatus } from './networkPlatform';
import { flush } from './syncQueue';

export interface UseNetworkStatusResult {
  isOnline: boolean;
  refresh: () => Promise<boolean>;
}

/**
 * Tracks connectivity and replays the offline sync queue on reconnect.
 * Uses Capacitor Network on native builds; falls back to window events on web.
 */
export function useNetworkStatus(): UseNetworkStatusResult {
  const [isOnline, setIsOnline] = useState(true);
  const wasOfflineRef = useRef(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const refresh = useCallback(async () => {
    const connected = await getNetworkConnected();
    setIsOnline(connected);
    return connected;
  }, []);

  useEffect(() => {
    let cancelled = false;

    void refresh().then((connected) => {
      if (!cancelled && !connected) {
        wasOfflineRef.current = true;
      }
    });

    void subscribeNetworkStatus((connected) => {
      setIsOnline(connected);

      if (connected && wasOfflineRef.current) {
        wasOfflineRef.current = false;
        void flush();
        return;
      }

      if (!connected) {
        wasOfflineRef.current = true;
      }
    }).then((unsubscribe) => {
      if (cancelled) {
        unsubscribe();
        return;
      }
      unsubscribeRef.current = unsubscribe;
    });

    return () => {
      cancelled = true;
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
    };
  }, [refresh]);

  return { isOnline, refresh };
}
