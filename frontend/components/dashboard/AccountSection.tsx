'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { SearchX, ArrowUpDown, Check } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { GmailAccountCard } from '@/components/tracker/GmailAccountCard';
import { EmptyState } from './EmptyState';
import { cn } from '@/lib/utils';
import type { AccountFilter, AccountSort, GmailAccount, ServiceTracker } from '@/types';

interface AccountSectionProps {
  query: string;
  onQueryChange: (q: string) => void;
  filter: AccountFilter;
  onFilterChange: (f: AccountFilter) => void;
  sort: AccountSort;
  onSortChange: (s: AccountSort) => void;
  accounts: GmailAccount[];
  onAddGmail: () => void;
  onStartCooldown: (tracker: ServiceTracker) => void;
  onEditCooldown: (tracker: ServiceTracker) => void;
  onRestart: (tracker: ServiceTracker) => void;
  onClear: (tracker: ServiceTracker) => void;
  onDelete: (account: GmailAccount) => void;
  onTrackerDelete?: (tracker: ServiceTracker) => void;
}

const FILTERS: { value: AccountFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'cooling', label: 'Cooling Down' },
];

const SORTS: { value: AccountSort; label: string }[] = [
  { value: 'ready-first', label: 'Ready First' },
  { value: 'ending-soon', label: 'Cooldown Ending Soon' },
  { value: 'newest', label: 'Newest Account' },
  { value: 'oldest', label: 'Oldest Account' },
  { value: 'alphabetical', label: 'Alphabetical' },
];

export function AccountSection({
  query,
  onQueryChange,
  filter,
  onFilterChange,
  sort,
  onSortChange,
  accounts,
  onAddGmail,
  onStartCooldown,
  onEditCooldown,
  onRestart,
  onClear,
  onDelete,
  onTrackerDelete,
}: AccountSectionProps) {
  const hasQuery = query.trim().length > 0;
  const sortLabel = SORTS.find((s) => s.value === sort)?.label ?? 'Sort';

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Gmail Accounts
        </h2>
      </div>

      {/* Search + Sort */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <SearchIcon />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search Gmail or Provider"
            className="h-9 rounded-lg pl-9"
            aria-label="Search Gmail or Provider"
          />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="h-9 gap-2">
              <ArrowUpDown className="h-3.5 w-3.5" />
              {sortLabel}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuRadioGroup value={sort} onValueChange={(v) => onSortChange(v as AccountSort)}>
              {SORTS.map((s) => (
                <DropdownMenuRadioItem key={s.value} value={s.value}>
                  {s.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Filter chips */}
      <div className="flex items-center gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => onFilterChange(f.value)}
              aria-pressed={active}
              className={cn(
                'relative rounded-full px-3 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              {active && (
                <motion.span
                  layoutId="filter-chip"
                  className="absolute inset-0 rounded-full bg-primary"
                  transition={{ type: 'spring', stiffness: 300, damping: 25 }}
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </button>
          );
        })}
      </div>

      {accounts.length === 0 ? (
        hasQuery || filter !== 'all' ? (
          <SearchEmpty query={query} />
        ) : (
          <EmptyState onAddGmail={onAddGmail} />
        )
      ) : (
        <div className="space-y-3">
          <AnimatePresence mode="popLayout">
            {accounts.map((account, i) => (
              <motion.div
                key={account.id}
                layout
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                <GmailAccountCard
                  account={account}
                  index={i}
                  onStartCooldown={onStartCooldown}
                  onEditCooldown={onEditCooldown}
                  onRestart={onRestart}
                  onClear={onClear}
                  onDelete={onDelete}
                  onTrackerDelete={onTrackerDelete}
                  defaultOpen={i === 0}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}

function SearchIcon() {
  return (
    <svg
      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function SearchEmpty({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/40 px-6 py-14 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-secondary">
        <SearchX className="h-6 w-6 text-muted-foreground" />
      </div>
      <p className="text-sm font-medium">No accounts match &ldquo;{query}&rdquo;</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Try a different email, provider name, or clear the search.
      </p>
    </div>
  );
}
