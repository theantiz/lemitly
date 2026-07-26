import { cn } from '@/lib/utils';
import { STATUS_CONFIG } from '@/constants/status';
import type { TrackerStatus } from '@/types';

interface StatusBadgeProps {
  status: TrackerStatus;
  className?: string;
  withIcon?: boolean;
}

export function StatusBadge({
  status,
  className,
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
        config.badge,
        className
      )}
    >
      {config.label}
    </span>
  );
}
