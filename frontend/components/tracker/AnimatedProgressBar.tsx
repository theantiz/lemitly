'use client';

import { useEffect, useMemo, useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { STATUS_CONFIG } from '@/constants/status';
import { getProviderAccent } from '@/constants/providers';
import { useNow } from '@/hooks/use-now';
import { getDaysElapsed, getProgressPercent } from '@/lib/tracker-utils';
import type { ServiceTracker } from '@/types';
import { cn } from '@/lib/utils';

interface AnimatedProgressBarProps {
  tracker: ServiceTracker;
  className?: string;
  showLabel?: boolean;
}

/**
 * Animated progress bar that fills from 0 -> current progress on mount and
 * continues to track live progress while a cooldown is active. Shows
 * "X / Y Days" context alongside the percentage.
 */
export function AnimatedProgressBar({
  tracker,
  className,
  showLabel = true,
}: AnimatedProgressBarProps) {
  const now = useNow(1_000);
  const config = STATUS_CONFIG[tracker.status];
  const accent = getProviderAccent(tracker.provider.id);
  const target = getProgressPercent(tracker, now);
  const daysElapsed = getDaysElapsed(tracker, now);
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    setPercent(target);
  }, [target]);

  const labelText = useMemo(() => {
    if (tracker.status === 'ready') return 'Ready';
    if (tracker.cooldownDays > 0) {
      return `${daysElapsed} / ${tracker.cooldownDays} Days`;
    }
    return `${percent}% Complete`;
  }, [tracker.status, tracker.cooldownDays, daysElapsed, percent]);

  // Use the provider brand accent for the bar when cooling, otherwise status color.
  const barColor = tracker.status === 'cooling' ? accent.bar : config.bar;

  return (
    <div className={cn('space-y-1.5', className)}>
      {showLabel && (
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-mono tabular-nums text-muted-foreground">
            {percent}% · {labelText}
          </span>
        </div>
      )}
      <Progress
        value={percent}
        indicatorClassName={cn(
          barColor,
          'transition-all duration-700 ease-out'
        )}
        aria-label={`${config.label} progress ${percent}% — ${labelText}`}
      />
    </div>
  );
}
