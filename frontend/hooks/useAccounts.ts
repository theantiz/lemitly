'use client';

import { useCallback, useEffect, useState } from 'react';
import { accountsApi } from '@/lib/api/accounts';
import { describeError } from '@/lib/api/client';
import type { GmailAccount, NewGmailInput, ServiceTracker } from '@/types';

interface UseAccountsResult {
  accounts: GmailAccount[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  addAccount: (input: NewGmailInput) => Promise<GmailAccount>;
  updateAccountConnectors: (id: string, providerSlugs: string[]) => Promise<GmailAccount>;
  deleteAccount: (id: string) => Promise<void>;
  /** Replace a single tracker within the cached accounts. */
  upsertTracker: (trackerId: string, updater: (t: ServiceTracker) => ServiceTracker) => void;
}

export function useAccounts(): UseAccountsResult {
  const [accounts, setAccounts] = useState<GmailAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await accountsApi.list();
      setAccounts(data);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addAccount = useCallback(async (input: NewGmailInput) => {
    const created = await accountsApi.create({
      email: input.email,
      provider_slugs: input.providerSlugs,
    });
    setAccounts((prev) => [...prev, created]);
    return created;
  }, []);

  const updateAccountConnectors = useCallback(
    async (id: string, providerSlugs: string[]) => {
      const updated = await accountsApi.update(id, {
        provider_slugs: providerSlugs,
      });
      setAccounts((prev) =>
        prev.map((account) => (account.id === id ? updated : account))
      );
      return updated;
    },
    []
  );

  const deleteAccount = useCallback(async (id: string) => {
    await accountsApi.remove(id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const upsertTracker = useCallback(
    (trackerId: string, updater: (t: ServiceTracker) => ServiceTracker) => {
      setAccounts((prev) =>
        prev.map((account) => ({
          ...account,
          trackers: account.trackers.map((t) => {
            if (t.id !== trackerId) return t;
            const next = updater(t);
            return {
              ...next,
              email: next.email || t.email,
            };
          }),
        }))
      );
    },
    []
  );

  return {
    accounts,
    loading,
    error,
    refresh,
    addAccount,
    updateAccountConnectors,
    deleteAccount,
    upsertTracker,
  };
}
