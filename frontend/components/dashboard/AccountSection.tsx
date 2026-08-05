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
  onEditConnectors: (account: GmailAccount) => void;
  onDelete: (account: GmailAccount) => void;
  onTrackerDelete?: (tracker: ServiceTracker) => void;
}

const FILTERS: { value: AccountFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'ready', label: 'Ready' },
  { value: 'cooling', label: 'Cooling Down' },
  { value: 'codex-ready', label: 'Codex Ready' },
  { value: 'antigravity-ready', label: 'Antigravity Ready' },
  { value: 'cursor-ready', label: 'Cursor Ready' },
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
  onEditConnectors,
  onDelete,
  onTrackerDelete,
}: AccountSectionProps) {
  const hasQuery = query.trim().length > 0;
  const sortLabel = SORTS.find((s) => s.value === sort)?.label ?? 'Sort';

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Mail Accounts
        </h2>
        {filter !== 'all' && (
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors font-medium"
          >
            Clear filter ×
          </button>
        )}
      </div>

      {/* Search + Controls row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {/* Search */}
        <div className="relative w-full sm:flex-1">
          <SearchIcon />
          <Input
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search by email or provider…"
            className="h-11 rounded-lg pl-9 pr-3 bg-secondary/40 border-border/60 focus:border-primary/50 text-sm placeholder:text-muted-foreground/60"
            aria-label="Search Mail or Provider"
          />
          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Clear search"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        <div className="flex w-full items-center gap-2 xs:w-auto">
          {/* Filter dropdown */}
          <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className={cn(
                'h-11 min-h-[44px] gap-1.5 px-3 text-sm border-border/60 flex-1 xs:flex-initial',
                filter !== 'all' && 'border-foreground/30 text-foreground'
              )}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z" />
              </svg>
              {FILTERS.find(f => f.value === filter)?.label ?? 'Filter'}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-40">
            {FILTERS.map((f) => (
              <DropdownMenuItem
                key={f.value}
                onClick={() => onFilterChange(f.value)}
                className={cn(
                  'flex items-center justify-between text-sm',
                  filter === f.value && 'text-foreground'
                )}
              >
                {f.label}
                {filter === f.value && (
                  <Check className="h-3.5 w-3.5 text-foreground" />
                )}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Sort dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="h-11 min-h-[44px] gap-1.5 px-3 text-sm border-border/60 flex-1 xs:flex-initial"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              <span className="hidden xs:inline">{sortLabel}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuRadioGroup value={sort} onValueChange={(v) => onSortChange(v as AccountSort)}>
              {SORTS.map((s) => (
                <DropdownMenuRadioItem key={s.value} value={s.value} className="text-sm">
                  {s.label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
        </div>
      </div>

      {/* Account list */}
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
                  onEditConnectors={onEditConnectors}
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
