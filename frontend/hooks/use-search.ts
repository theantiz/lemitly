'use client';

import { useMemo, useState } from 'react';
import type { AccountFilter, AccountSort, GmailAccount } from '@/types';
import { getSoonestRestoreAt } from '@/lib/tracker-utils';

export interface UseSearchResult {
  query: string;
  setQuery: (q: string) => void;
  filter: AccountFilter;
  setFilter: (f: AccountFilter) => void;
  sort: AccountSort;
  setSort: (s: AccountSort) => void;
  filtered: GmailAccount[];
}

/**
 * Combined search + filter + sort for the account list.
 * Search matches email and provider names.
 * Filter narrows to accounts with ready/cooling trackers.
 * Sort orders accounts by readiness, cooldown proximity, recency, or name.
 */
export function useSearch(accounts: GmailAccount[]): UseSearchResult {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<AccountFilter>('all');
  const [sort, setSort] = useState<AccountSort>('ready-first');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();

    // 1. Search: email or any provider name
    const searched = q
      ? accounts.filter((account) => {
          const emailMatch = account.email.toLowerCase().includes(q);
          const providerMatch = account.trackers.some((t) =>
            t.provider.name.toLowerCase().includes(q)
          );
          return emailMatch || providerMatch;
        })
      : accounts;

    // 2. Filter: ready / cooling / provider-ready
    const filteredByStatus = searched.filter((account) => {
      if (filter === 'all') return true;
      const hasReady = account.trackers.some((t) => t.status === 'ready');
      const hasCooling = account.trackers.some((t) => t.status === 'cooling');
      
      if (filter === 'ready') return hasReady;
      if (filter === 'cooling') return hasCooling;
      if (filter === 'codex-ready') {
        return account.trackers.some((t) => t.provider.id === 'codex' && t.status === 'ready');
      }
      if (filter === 'antigravity-ready') {
        return account.trackers.some((t) => t.provider.id === 'antigravity' && t.status === 'ready');
      }
      if (filter === 'cursor-ready') {
        return account.trackers.some((t) => t.provider.id === 'cursor' && t.status === 'ready');
      }
      return true;
    });

    // 3. Sort
    const sorted = [...filteredByStatus].sort((a, b) => {
      switch (sort) {
        case 'ready-first': {
          const aReady = a.trackers.some((t) => t.status === 'ready');
          const bReady = b.trackers.some((t) => t.status === 'ready');
          if (aReady !== bReady) return aReady ? -1 : 1;
          return a.email.localeCompare(b.email);
        }
        case 'ending-soon': {
          const aTime = a.id ? getSoonestRestoreAt(a) : null;
          const bTime = b.id ? getSoonestRestoreAt(b) : null;
          if (!aTime && !bTime) return 0;
          if (!aTime) return 1;
          if (!bTime) return -1;
          return new Date(aTime).getTime() - new Date(bTime).getTime();
        }
        case 'newest':
          return b.id.localeCompare(a.id);
        case 'oldest':
          return a.id.localeCompare(b.id);
        case 'alphabetical':
          return a.email.localeCompare(b.email);
        default:
          return 0;
      }
    });

    return sorted;
  }, [query, filter, sort, accounts]);

  return { query, setQuery, filter, setFilter, sort, setSort, filtered };
}
