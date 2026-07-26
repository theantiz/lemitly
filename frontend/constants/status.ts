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
    text: 'text-foreground',
    badge: 'bg-primary/10 text-foreground border-border/60',
    dot: 'bg-primary',
    bar: 'bg-primary',
    icon: CheckCircle2,
  },
  cooling: {
    label: 'Cooling Down',
    text: 'text-muted-foreground',
    badge: 'bg-secondary text-muted-foreground border-border',
    dot: 'bg-muted-foreground/50',
    bar: 'bg-muted-foreground/50',
    icon: Clock,
  },
};
