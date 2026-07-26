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
  withIcon = true,
}: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        config.badge,
        className
      )}
    >
      {withIcon && <Icon className="h-3 w-3" />}
      {config.label}
    </span>
  );
}
