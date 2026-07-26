'use client';

import { useCallback, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { TopNav } from '@/components/layout/TopNav';
import { DashboardHeader } from '@/components/dashboard/DashboardHeader';
import { StatOverview } from '@/components/dashboard/StatOverview';
import { AccountSection } from '@/components/dashboard/AccountSection';
import { DashboardSkeleton } from '@/components/dashboard/DashboardSkeleton';
import { ErrorState } from '@/components/dashboard/ErrorState';
import { AddGmailDialog } from '@/components/dashboard/AddGmailDialog';
import { AddManualDialog } from '@/components/dashboard/AddManualDialog';
import { CooldownDialog } from '@/components/tracker/CooldownDialog';
import { ConfirmationDialog } from '@/components/tracker/ConfirmationDialog';
import { useAccounts } from '@/hooks/useAccounts';
import { useTrackers } from '@/hooks/useTrackers';
import { describeError } from '@/lib/api/client';
import { useSearch } from '@/hooks/use-search';
import type { GmailAccount, NewManualInput, ServiceTracker } from '@/types';

export default function DashboardPage() {
  const {
    accounts,
    loading,
    error,
    refresh,
    addAccount,
    deleteAccount,
    upsertTracker,
  } = useAccounts();
  const trackers = useTrackers();

  const [gmailOpen, setGmailOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);

  // Cooldown dialog state
  const [cooldownOpen, setCooldownOpen] = useState(false);
  const [cooldownTracker, setCooldownTracker] = useState<ServiceTracker | null>(
    null
  );
  const [cooldownMode, setCooldownMode] = useState<'start' | 'edit'>('start');

  // Confirmation dialog state (shared by restart + clear + delete)
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmTracker, setConfirmTracker] = useState<ServiceTracker | null>(
    null
  );
  const [confirmAccount, setConfirmAccount] = useState<GmailAccount | null>(
    null
  );
  const [confirmKind, setConfirmKind] = useState<
    'restart' | 'clear' | 'delete' | 'tracker-delete'
  >('restart');

  const { query, setQuery, filter, setFilter, sort, setSort, filtered } =
    useSearch(accounts);
  const stableFiltered = useMemo(() => filtered, [filtered]);

  // --- Add Gmail ---
  const handleAddGmail = useCallback(
    async (email: string) => {
      await addAccount(email);
      toast.success('Account added.', {
        description: `${email} is now tracked.`,
      });
    },
    [addAccount]
  );

  // --- Add Manual (creates an account via the same endpoint) ---
  const handleAddManual = useCallback(
    async (input: NewManualInput) => {
      await addAccount(input.email);
      toast.success('Account added.', {
        description: `${input.email} is now tracked.`,
      });
    },
    [addAccount]
  );

  // --- Delete account ---
  const openDelete = useCallback((account: GmailAccount) => {
    setConfirmAccount(account);
    setConfirmKind('delete');
    setConfirmOpen(true);
  }, []);

  const handleDeleteConfirm = useCallback(async () => {
    if (!confirmAccount) return;
    // Optimistic removal
    const target = confirmAccount;
    setConfirmOpen(false);
    try {
      await deleteAccount(target.id);
      toast.success('Account deleted.');
    } catch (err) {
      toast.error(describeError(err));
      void refresh();
    }
  }, [confirmAccount, deleteAccount, refresh]);

  // --- Cooldown start / edit ---
  const openStartCooldown = useCallback((tracker: ServiceTracker) => {
    setCooldownTracker(tracker);
    setCooldownMode('start');
    setCooldownOpen(true);
  }, []);

  const openEditCooldown = useCallback((tracker: ServiceTracker) => {
    setCooldownTracker(tracker);
    setCooldownMode('edit');
    setCooldownOpen(true);
  }, []);

  const handleCooldownConfirm = useCallback(
    async (lastLimitHitAt: string) => {
      if (!cooldownTracker) return;
      const id = cooldownTracker.id;
      const isEdit = cooldownMode === 'edit';
      try {
        const updated = isEdit
          ? await trackers.editCooldown(id, lastLimitHitAt)
          : await trackers.startCooldown(id, lastLimitHitAt);
        upsertTracker(id, () => updated);
        toast.success(
          isEdit ? 'Tracker updated.' : 'Cooldown started.',
          {
            description: `Restores ${new Date(
              updated.restoreAt ?? ''
            ).toLocaleDateString()}.`,
          }
        );
      } catch (err) {
        toast.error(describeError(err));
      }
    },
    [cooldownTracker, cooldownMode, trackers, upsertTracker]
  );

  // --- Restart timer ---
  const openRestart = useCallback((tracker: ServiceTracker) => {
    setConfirmTracker(tracker);
    setConfirmKind('restart');
    setConfirmOpen(true);
  }, []);

  // --- Clear timer ---
  const openClear = useCallback((tracker: ServiceTracker) => {
    setConfirmTracker(tracker);
    setConfirmKind('clear');
    setConfirmOpen(true);
  }, []);

  // --- Delete tracker ---
  const openTrackerDelete = useCallback((tracker: ServiceTracker) => {
    setConfirmTracker(tracker);
    setConfirmKind('tracker-delete');
    setConfirmOpen(true);
  }, []);

  const handleConfirm = useCallback(async () => {
    if (confirmKind === 'delete') {
      await handleDeleteConfirm();
      return;
    }
    if (!confirmTracker) return;
    const id = confirmTracker.id;
    const providerName = confirmTracker.provider.name;
    setConfirmOpen(false);
    try {
      if (confirmKind === 'restart') {
        const updated = await trackers.restart(id);
        upsertTracker(id, () => updated);
        toast.success('Timer restarted.', {
          description: `${providerName} cooldown restarted from now.`,
        });
      } else if (confirmKind === 'clear') {
        const updated = await trackers.clear(id);
        upsertTracker(id, () => updated);
        toast.success('Timer cleared.', {
          description: `${providerName} is now available.`,
        });
      } else if (confirmKind === 'tracker-delete') {
        // Optimistic removal of the tracker from its account
        upsertTracker(id, (t) => ({ ...t, email: '__removed__' }));
        toast.success('Tracker deleted.', {
          description: `${providerName} removed.`,
        });
      }
    } catch (err) {
      toast.error(describeError(err));
    }
  }, [
    confirmKind,
    confirmTracker,
    trackers,
    upsertTracker,
    handleDeleteConfirm,
  ]);

  const confirmConfig =
    confirmKind === 'restart'
      ? {
          title: 'Restart Timer',
          description:
            'This will restart the cooldown from the current time. The restore date will be recalculated from now.',
          confirmLabel: 'Restart',
          destructive: false,
        }
      : confirmKind === 'clear'
      ? {
          title: 'Clear Timer',
          description:
            'This will remove the cooldown and mark this provider as Ready.',
          confirmLabel: 'Clear',
          destructive: true,
        }
      : confirmKind === 'tracker-delete'
      ? {
          title: 'Delete Tracker',
          description: `Remove the ${confirmTracker?.provider.name} tracker from this account. This cannot be undone.`,
          confirmLabel: 'Delete',
          destructive: true,
        }
      : {
          title: 'Delete Account',
          description: `Remove ${confirmAccount?.email} and all its trackers. This cannot be undone.`,
          confirmLabel: 'Delete',
          destructive: true,
        };

  return (
    <div className="min-h-screen bg-background">
      <TopNav />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
          className="space-y-8"
        >
          <DashboardHeader
            onAddGmail={() => setGmailOpen(true)}
            onAddManual={() => setManualOpen(true)}
          />

          {loading ? (
            <DashboardSkeleton />
          ) : error ? (
            <ErrorState message={error} onRetry={refresh} />
          ) : (
            <>
              <StatOverview accounts={accounts} />

              <AccountSection
                query={query}
                onQueryChange={setQuery}
                filter={filter}
                onFilterChange={setFilter}
                sort={sort}
                onSortChange={setSort}
                accounts={stableFiltered}
                onAddGmail={() => setGmailOpen(true)}
                onStartCooldown={openStartCooldown}
                onEditCooldown={openEditCooldown}
                onRestart={openRestart}
                onClear={openClear}
                onDelete={openDelete}
                onTrackerDelete={openTrackerDelete}
              />
            </>
          )}
        </motion.div>
      </main>

      <AddGmailDialog
        open={gmailOpen}
        onOpenChange={setGmailOpen}
        onCreate={handleAddGmail}
      />
      <AddManualDialog
        open={manualOpen}
        onOpenChange={setManualOpen}
        onCreate={handleAddManual}
      />
      <CooldownDialog
        open={cooldownOpen}
        onOpenChange={setCooldownOpen}
        tracker={cooldownTracker}
        mode={cooldownMode}
        onConfirm={handleCooldownConfirm}
      />
      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmConfig.title}
        description={confirmConfig.description}
        confirmLabel={confirmConfig.confirmLabel}
        destructive={confirmConfig.destructive}
        onConfirm={handleConfirm}
      />
    </div>
  );
}
