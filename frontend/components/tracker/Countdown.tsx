'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useNow } from '@/hooks/use-now';
import { getRemainingTime } from '@/lib/tracker-utils';
import type { ServiceTracker } from '@/types';
import { cn } from '@/lib/utils';

interface CountdownProps {
  tracker: ServiceTracker;
  className?: string;
}

/**
 * Live countdown to restore_at. The value animates (key-swap fade) whenever
 * the display label changes so the eye is drawn to the number ticking down.
 */
export function Countdown({ tracker, className }: CountdownProps) {
  const now = useNow();
  const remaining = getRemainingTime(tracker, now);
  const status = tracker.status;

  return (
    <span
      className={cn(
        'font-mono text-base font-semibold tabular-nums',
        status === 'ready' && 'text-success',
        status === 'cooling' && 'text-foreground',
        className
      )}
      aria-live="polite"
      aria-label={`Restores in ${remaining.label}`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={remaining.label}
          initial={{ opacity: 0.4, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="inline-block"
        >
          {remaining.label}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

type StaticStatus = 'ready' | 'cooling';

/** Static countdown that doesn't tick — for contexts without a tracker. */
export function CountdownLabel({
  label,
  status,
  className,
}: {
  label: string;
  status: StaticStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'font-mono text-base font-semibold tabular-nums',
        status === 'ready' && 'text-success',
        status === 'cooling' && 'text-foreground',
        className
      )}
    >
      {label}
    </span>
  );
}
