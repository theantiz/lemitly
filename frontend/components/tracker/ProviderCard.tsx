'use client';

import { Play, Pencil, MoreVertical, RotateCcw, Eraser, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ProviderLogo } from '@/components/providers/ProviderLogo';
import { StatusBadge } from './StatusBadge';
import { Countdown } from './Countdown';
import { AnimatedProgressBar } from './AnimatedProgressBar';
import { getProviderAccent } from '@/constants/providers';
import { formatDateTime } from '@/lib/tracker-utils';
import type { ServiceTracker } from '@/types';
import type { OfflineServiceTracker } from '@/lib/offline/types';
import { UnsyncedIndicator } from '@/components/offline/UnsyncedIndicator';
import { cn } from '@/lib/utils';

interface ProviderCardProps {
  tracker: ServiceTracker;
  index: number;
  onStartCooldown: (tracker: ServiceTracker) => void;
  onEditCooldown: (tracker: ServiceTracker) => void;
  onRestart: (tracker: ServiceTracker) => void;
  onClear: (tracker: ServiceTracker) => void;
  onDelete?: (tracker: ServiceTracker) => void;
}

export function ProviderCard({
  tracker,
  index,
  onStartCooldown,
  onEditCooldown,
  onRestart,
  onClear,
  onDelete,
}: ProviderCardProps) {
  const status = tracker.status;
  const hasCooldown = status === 'cooling';
  const accent = getProviderAccent(tracker.provider.id);
  
  const isTombstoned = (tracker as OfflineServiceTracker).offline?.tombstoned;
  const isDirty = (tracker as OfflineServiceTracker).offline?.dirty;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.05 * index, ease: 'easeOut' }}
      className={cn(
        'group rounded-xl border border-border bg-background/40 p-4',
        'transition-all duration-200 hover:border-border/70 hover:bg-background/70 hover:shadow-sm',
        isTombstoned && 'opacity-50 grayscale pointer-events-none'
      )}
    >
      {/* Row 1 — Provider name + status */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
              accent.iconBg
            )}
          >
            <ProviderLogo providerId={tracker.provider.id} size="md" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-medium leading-tight">
                {tracker.provider.name}
              </p>
              <UnsyncedIndicator dirty={isDirty} tombstoned={isTombstoned} />
            </div>
            <p className="text-xs text-muted-foreground">
              {tracker.cooldownDays} day cooldown
            </p>
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      {/* Row 2 — Countdown (primary info) */}
      <div className="mt-4 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">
          {hasCooldown ? 'Restores In' : 'Status'}
        </span>
        {hasCooldown ? (
          <Countdown tracker={tracker} className="text-lg font-bold text-foreground" />
        ) : (
          <span className="text-lg font-bold text-foreground">
            Available Now
          </span>
        )}
      </div>

      {/* Row 3 — Progress */}
      <div className="mt-3">
        <AnimatedProgressBar tracker={tracker} />
      </div>

      {/* Row 4 — Dates */}
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-lg border border-border/60 bg-background/30 px-3 py-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Restore Date
          </p>
          <p className="mt-0.5 truncate text-sm font-medium">
            {formatDateTime(tracker.restoreAt)}
          </p>
        </div>
        <div className="rounded-lg border border-border/60 bg-background/30 px-3 py-2">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Last Limit Hit
          </p>
          <p className="mt-0.5 truncate text-sm font-medium">
            {formatDateTime(tracker.lastLimitHitAt)}
          </p>
        </div>
      </div>

      {/* Row 5 — Actions: primary + More dropdown */}
      <div className="mt-4 flex items-center justify-end gap-2">
        {hasCooldown ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onEditCooldown(tracker)}
          >
            <Pencil className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Edit Cooldown</span>
            <span className="sm:hidden">Edit</span>
          </Button>
        ) : (
          <Button
            variant="default"
            size="sm"
            onClick={() => onStartCooldown(tracker)}
          >
            <Play className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Start Cooldown</span>
            <span className="sm:hidden">Start</span>
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="More actions"
              className="text-muted-foreground hover:text-foreground"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-44">
            <DropdownMenuItem
              onClick={() => onRestart(tracker)}
              disabled={!tracker.lastLimitHitAt}
            >
              <RotateCcw className="mr-2 h-4 w-4" />
              Restart Timer
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onClear(tracker)}
              disabled={!tracker.lastLimitHitAt}
            >
              <Eraser className="mr-2 h-4 w-4" />
              Clear Timer
            </DropdownMenuItem>
            {onDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => onDelete(tracker)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  Delete Tracker
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </motion.div>
  );
}
