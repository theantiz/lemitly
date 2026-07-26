import { CheckCircle2, Clock } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { TrackerStatus } from '@/types';

interface StatusConfig {
  label: string;
  text: string;
  badge: string;
  dot: string;
  bar: string;
  icon: LucideIcon;
}

export const STATUS_CONFIG: Record<TrackerStatus, StatusConfig> = {
  ready: {
    label: 'Available Now',
    text: 'text-success',
    badge: 'bg-success/10 text-success border-success/20',
    dot: 'bg-success',
    bar: 'bg-success',
    icon: CheckCircle2,
  },
  cooling: {
    label: 'Cooling Down',
    text: 'text-warning',
    badge: 'bg-warning/10 text-warning border-warning/20',
    dot: 'bg-warning',
    bar: 'bg-warning',
    icon: Clock,
  },
};
