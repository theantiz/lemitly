'use client';

import { motion } from 'framer-motion';
import { Card } from '@/components/ui/card';
import { Clock } from 'lucide-react';
import type { GmailAccount, ServiceTracker } from '@/types';
import { Countdown } from '@/components/tracker/Countdown';
import { getProviderAccent } from '@/constants/providers';
import { cn } from '@/lib/utils';

interface NextReadyCardProps {
  tracker: ServiceTracker;
  account: GmailAccount;
}

export function NextReadyCard({ tracker, account }: NextReadyCardProps) {
  const accent = getProviderAccent(tracker.provider.id);

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2, ease: 'easeOut' }}
      whileHover={{ y: -3 }}
      className="col-span-2 xl:col-span-4 mt-2"
    >
      <Card className="group relative overflow-hidden p-5 transition-shadow hover:shadow-card-hover border border-border/60 bg-gradient-to-r from-background to-secondary/20">
        <div className="flex items-center justify-between">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 text-muted-foreground mb-1">
              <Clock className="w-4 h-4" />
              <span className="text-sm font-semibold tracking-tight uppercase">Next Ready Account</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold">{tracker.provider.name}</span>
              <span className="text-sm text-muted-foreground">on {account.email}</span>
            </div>
          </div>
          
          <div className="flex flex-col items-end">
            <span className="text-xs font-semibold uppercase text-muted-foreground mb-1">Restores In</span>
            <div className={cn("px-3 py-1.5 rounded-md border border-border/40 font-semibold shadow-sm", accent.badge)}>
              <Countdown tracker={tracker} />
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
}
