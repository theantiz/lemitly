'use client';

import { CloudOff } from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

interface UnsyncedIndicatorProps {
  dirty?: boolean;
  tombstoned?: boolean;
  className?: string;
}

export function UnsyncedIndicator({ dirty, tombstoned, className }: UnsyncedIndicatorProps) {
  if (!dirty && !tombstoned) return null;

  const isTombstoned = !!tombstoned;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className={cn(
              'flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-800/50 border border-slate-700/50 text-amber-500',
              isTombstoned && 'text-red-500',
              className
            )}
          >
            <CloudOff className="h-3 w-3" />
          </div>
        </TooltipTrigger>
        <TooltipContent side="top">
          <p className="text-xs">
            {isTombstoned ? 'Pending delete while offline' : 'Pending sync'}
          </p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
