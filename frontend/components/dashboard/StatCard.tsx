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
  ready: 'text-foreground bg-primary/10 border border-border/40',
  cooling: 'text-muted-foreground bg-secondary border border-border',
  total: 'text-foreground bg-primary/10 border border-border/40',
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
