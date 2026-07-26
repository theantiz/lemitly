'use client';

import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type { StatItem } from '@/types';

interface StatCardProps {
  stat: StatItem;
  index: number;
}

const STATUS_ICON_CLASS: Record<StatItem['status'], string> = {
  ready: 'text-success bg-success/10',
  cooling: 'text-warning bg-warning/10',
  total: 'text-primary bg-primary/10',
};

export function StatCard({ stat, index }: StatCardProps) {
  const Icon = stat.icon;
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06 * index, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
    >
      <Card className="group relative overflow-hidden p-5 transition-shadow hover:shadow-card-hover">
        <div className="flex items-start justify-between">
          <span
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-xl',
              STATUS_ICON_CLASS[stat.status]
            )}
          >
            <Icon className="h-5 w-5" />
          </span>
        </div>
        <div className="mt-4">
          <p className="text-3xl font-semibold tracking-tight tabular-nums">
            {stat.value}
          </p>
          <p className="mt-1 text-sm font-medium text-foreground/90">
            {stat.label}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {stat.description}
          </p>
        </div>
      </Card>
    </motion.div>
  );
}
