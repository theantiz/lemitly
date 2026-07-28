'use client';

import { useEffect } from 'react';
import { WifiOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNetworkSync } from '@/components/providers/NetworkSyncProvider';

export function OfflineBanner() {
  const { isOnline, pendingCount } = useNetworkSync();
  const isVisible = !isOnline || pendingCount > 0;

  useEffect(() => {
    document.documentElement.style.setProperty(
      '--sync-banner-offset',
      isVisible ? '4rem' : '0px'
    );
    return () => {
      document.documentElement.style.setProperty('--sync-banner-offset', '0px');
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        className="fixed right-4 z-50 flex w-max max-w-[calc(100vw-2rem)] shrink-0 items-center gap-3 whitespace-nowrap rounded-full border border-border/80 bg-card/90 px-4 py-2.5 text-sm font-medium text-foreground shadow-card backdrop-blur-md"
        style={{ bottom: 'calc(1rem + var(--safe-bottom))' }}
      >
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 shrink-0 text-muted-foreground" />
            <span>You are offline</span>
          </>
        ) : (
          <>
            <div className="h-2 w-2 shrink-0 rounded-full bg-primary animate-pulse" />
            <span>Syncing...</span>
          </>
        )}

        {pendingCount > 0 && (
          <>
            <span className="mx-1 h-4 w-px shrink-0 bg-border" />
            <span className="shrink-0 text-muted-foreground">
              {pendingCount} {pendingCount === 1 ? 'change' : 'changes'} pending
            </span>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
