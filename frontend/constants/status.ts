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
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    dot: 'bg-primary',
    bar: 'bg-primary',
    icon: CheckCircle2,
  },
  cooling: {
    label: 'Cooling Down',
    text: 'text-rose-400/80',
    badge: 'bg-secondary text-rose-300/80 border-border',
    dot: 'bg-primary/60',
    bar: 'bg-primary/60',
    icon: Clock,
  },
};
