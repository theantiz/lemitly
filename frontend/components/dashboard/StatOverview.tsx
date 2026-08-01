'use client';

import { memo } from 'react';
import { CheckCircle2, Clock, Users, Boxes } from 'lucide-react';
import { StatCard } from './StatCard';
import { NextReadyCard } from './NextReadyCard';
import { useNextReady } from '@/hooks/useNextReady';
import type { GmailAccount, StatItem } from '@/types';

interface StatOverviewProps {
  accounts: GmailAccount[];
}

function StatOverviewComponent({ accounts }: StatOverviewProps) {
  const allTrackers = accounts.flatMap((a) => a.trackers);
  const ready = allTrackers.filter((t) => t.status === 'ready').length;
  const cooling = allTrackers.filter((t) => t.status === 'cooling').length;
  // Unique provider names across all trackers
  const providerCount = new Set(allTrackers.map((t) => t.provider.name)).size;
  const { nextReadyTracker, nextReadyAccount } = useNextReady(accounts);

  const stats: StatItem[] = [
    {
      id: 'accounts',
      label: 'Accounts',
      value: accounts.length,
      icon: Users,
      status: 'total',
      description: 'Mail connected',
    },
    {
      id: 'providers',
      label: 'Providers',
      value: providerCount,
      icon: Boxes,
      status: 'total',
      description: 'Services tracked',
    },
    {
      id: 'ready',
      label: 'Ready',
      value: ready,
      icon: CheckCircle2,
      status: 'ready',
      description: 'Available now',
    },
    {
      id: 'cooling',
      label: 'Cooling Down',
      value: cooling,
      icon: Clock,
      status: 'cooling',
      description: 'In cooldown',
    },
  ];

  return (
    <div className="flex flex-col">
      <div className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {stats.map((stat, i) => (
          <StatCard key={stat.id} stat={stat} index={i} />
        ))}
      </div>
      {nextReadyTracker && nextReadyAccount && (
        <NextReadyCard tracker={nextReadyTracker} account={nextReadyAccount} />
      )}
    </div>
  );
}

export const StatOverview = memo(StatOverviewComponent);
