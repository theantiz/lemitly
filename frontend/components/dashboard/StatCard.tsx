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
  ready: 'text-rose-300 bg-primary/10 border border-primary/20',
  cooling: 'text-rose-300/80 bg-secondary border border-border',
  total: 'text-rose-300 bg-primary/10 border border-primary/20',
};

export function StatCard({ stat, index }: StatCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.06 * index, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
    >
      <Card className="group relative overflow-hidden p-5 transition-shadow hover:shadow-card-hover">
        <div>
          <p className="text-3xl font-bold tracking-tight tabular-nums">
            {stat.value}
          </p>
          <p className="mt-1 text-sm font-semibold text-foreground/90">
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
