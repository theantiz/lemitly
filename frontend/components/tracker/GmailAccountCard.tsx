'use client';

import { useState } from 'react';
import { ChevronDown, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { StatusBadge } from './StatusBadge';
import { ProviderCard } from './ProviderCard';
import { ProviderLogo } from '@/components/providers/ProviderLogo';
import { getAccountSummary, initialsFromEmail } from '@/lib/tracker-utils';
import type { GmailAccount, ServiceTracker } from '@/types';
import type { OfflineGmailAccount } from '@/lib/offline/types';
import { UnsyncedIndicator } from '@/components/offline/UnsyncedIndicator';
import { cn } from '@/lib/utils';

interface GmailAccountCardProps {
  account: GmailAccount;
  index: number;
  onStartCooldown: (tracker: ServiceTracker) => void;
  onEditCooldown: (tracker: ServiceTracker) => void;
  onRestart: (tracker: ServiceTracker) => void;
  onClear: (tracker: ServiceTracker) => void;
  onEditConnectors: (account: GmailAccount) => void;
  onDelete: (account: GmailAccount) => void;
  onTrackerDelete?: (tracker: ServiceTracker) => void;
  defaultOpen?: boolean;
}

export function GmailAccountCard({
  account,
  index,
  onStartCooldown,
  onEditCooldown,
  onRestart,
  onClear,
  onEditConnectors,
  onDelete,
  onTrackerDelete,
  defaultOpen = false,
}: GmailAccountCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  const summary = getAccountSummary(account);
  const readyTrackers = account.trackers.filter((t) => t.status === 'ready');
  const dominantStatus: 'ready' | 'cooling' =
    summary.hasReady ? 'ready' : 'cooling';

  // Crimson border highlight accents
  const highlightBorder = summary.hasReady
    ? 'border-l-4 border-l-primary'
    : summary.allCooling
    ? 'border-l-4 border-l-primary/40'
    : 'border-l-4 border-l-transparent';

  const isTombstoned = (account as OfflineGmailAccount).offline?.tombstoned;
  const isDirty = (account as OfflineGmailAccount).offline?.dirty;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: 0.04 * index, ease: 'easeOut' }}
      className={cn(
        'rounded-xl border border-border bg-card shadow-card',
        'transition-colors hover:border-primary/40',
        highlightBorder,
        isTombstoned && 'opacity-50 grayscale pointer-events-none'
      )}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((v) => !v);
          }
        }}
        aria-expanded={open}
        aria-controls={`account-content-${account.id}`}
        className={cn(
          'flex w-full cursor-pointer items-center gap-3 p-4 text-left',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-xl'
        )}
      >
        <Avatar className="h-10 w-10 shrink-0 rounded-xl border border-border/80">
          <AvatarFallback className="rounded-xl bg-secondary text-xs font-bold text-foreground">
            {initialsFromEmail(account.email)}
          </AvatarFallback>
        </Avatar>

        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="truncate text-sm font-semibold tracking-tight">{account.email}</p>
              <UnsyncedIndicator dirty={isDirty} tombstoned={isTombstoned} />
            </div>
            {summary.hasReady ? (
              <div
                className="mt-1 flex h-5 items-center gap-1.5"
                aria-label={`Available: ${readyTrackers
                  .map((tracker) => tracker.provider.name)
                  .join(', ')}`}
              >
                {readyTrackers.map((tracker) => (
                  <span
                    key={tracker.id}
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border/70 bg-secondary/70"
                    title={tracker.provider.name}
                  >
                    <ProviderLogo providerId={tracker.provider.id} size="sm" />
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                {summary.label}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <StatusBadge
            status={dominantStatus}
            className="hidden xs:inline-flex"
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`More actions for ${account.email}`}
                onClick={(e) => e.stopPropagation()}
                className="text-muted-foreground hover:text-destructive"
              >
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onEditConnectors(account);
                }}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Edit Connectors
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(account);
                }}
                className="text-destructive focus:text-destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Account
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200',
              open && 'rotate-180'
            )}
          />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={`account-content-${account.id}`}
            key="content"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="overflow-hidden"
          >
            <div className="grid gap-3 border-t border-border p-4 sm:grid-cols-2">
              {account.trackers.map((t, i) => (
                <ProviderCard
                  key={t.id}
                  tracker={t}
                  index={i}
                  onStartCooldown={onStartCooldown}
                  onEditCooldown={onEditCooldown}
                  onRestart={onRestart}
                  onClear={onClear}
                  onDelete={onTrackerDelete}
                />
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
