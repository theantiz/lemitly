'use client';

import { WifiOff } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNetworkSync } from '@/components/providers/NetworkSyncProvider';

export function OfflineBanner() {
  const { isOnline, pendingCount } = useNetworkSync();

  // If online and nothing is pending, don't show the banner
  if (isOnline && pendingCount === 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: '100%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: '100%', opacity: 0 }}
        transition={{ type: 'spring', stiffness: 300, damping: 25 }}
        className="fixed left-1/2 z-50 -translate-x-1/2 flex items-center gap-3 rounded-full bg-slate-900/90 px-4 py-2.5 text-sm font-medium text-slate-50 shadow-lg backdrop-blur-md border border-slate-700/50"
        style={{ bottom: 'calc(1rem + var(--safe-bottom))' }}
      >
        {!isOnline ? (
          <>
            <WifiOff className="h-4 w-4 text-amber-500" />
            <span>You are offline</span>
          </>
        ) : (
          <>
            <div className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
            <span>Syncing...</span>
          </>
        )}
        
        {pendingCount > 0 && (
          <>
            <span className="w-px h-4 bg-slate-700 mx-1" />
            <span className="text-slate-300">
              {pendingCount} {pendingCount === 1 ? 'change' : 'changes'} pending
            </span>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
