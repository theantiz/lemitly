'use client';

import { useEffect, useState } from 'react';
import { Check, Mail, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogBody,
  DialogFooter,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROVIDER_LIST } from '@/constants/providers';
import { ProviderLogo } from '@/components/providers/ProviderLogo';
import type { GmailAccount, NewGmailInput } from '@/types';
import { cn } from '@/lib/utils';

interface AddGmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: GmailAccount | null;
  onSubmit: (input: NewGmailInput) => Promise<void>;
}

export function AddGmailDialog({
  open,
  onOpenChange,
  account = null,
  onSubmit,
}: AddGmailDialogProps) {
  const [email, setEmail] = useState('');
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const isEditing = Boolean(account);

  useEffect(() => {
    if (!open) return;
    setEmail(account?.email ?? '');
    setSelectedSlugs(
      account
        ? account.trackers.map((tracker) => tracker.provider.id)
        : PROVIDER_LIST.map((provider) => provider.slug)
    );
    setError(null);
  }, [account, open]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) {
      setError('Email address is required.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Enter a valid email address.');
      return;
    }
    if (selectedSlugs.length === 0) {
      setError('Choose at least one connector.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit({ email: trimmed, providerSlugs: selectedSlugs });
      reset();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setEmail(account?.email ?? '');
    setSelectedSlugs(
      account
        ? account.trackers.map((tracker) => tracker.provider.id)
        : PROVIDER_LIST.map((provider) => provider.slug)
    );
    setError(null);
  }

  function toggleProvider(slug: string, checked: boolean) {
    setSelectedSlugs((current) =>
      checked
        ? Array.from(new Set([...current, slug]))
        : current.filter((selectedSlug) => selectedSlug !== slug)
    );
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    if (!submitting) onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        {/* ── Header ─────────────────────────────────────────────────── */}
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
              <Mail className="h-4 w-4 text-primary" />
            </span>
            <DialogTitle>
              {isEditing ? 'Edit Connectors' : 'Add Mail Account'}
            </DialogTitle>
          </div>
          <DialogDescription className="mt-1">
            Choose the connectors this mail account should track.
          </DialogDescription>
        </DialogHeader>

        {/* ── Scrollable body ────────────────────────────────────────── */}
        <DialogBody>
          <form
            id="add-gmail-form"
            onSubmit={handleSubmit}
            className="space-y-5"
          >
            {/* Email field */}
            <div className="space-y-2">
              <Label
                htmlFor="gmail-email"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Email Address
              </Label>
              <Input
                id="gmail-email"
                type="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoFocus
                disabled={submitting || isEditing}
                className="h-11"
              />
            </div>

            {/* Provider connector list */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Connectors
              </Label>
              <div className="grid gap-2">
                {PROVIDER_LIST.map((provider) => {
                  const checked = selectedSlugs.includes(provider.slug);
                  return (
                    <label
                      key={provider.slug}
                      htmlFor={`connector-${provider.slug}`}
                      className={cn(
                        'flex min-h-[56px] cursor-pointer items-center gap-3.5 rounded-xl border px-4 py-3',
                        'transition-all',
                        checked
                          ? 'border-primary/40 bg-primary/8'
                          : 'border-border/50 bg-secondary/20 hover:bg-secondary/40 hover:border-border',
                        submitting && 'cursor-not-allowed opacity-60'
                      )}
                    >
                      <input
                        id={`connector-${provider.slug}`}
                        type="checkbox"
                        checked={checked}
                        onChange={(event) =>
                          toggleProvider(provider.slug, event.target.checked)
                        }
                        disabled={submitting}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border transition-colors',
                          checked
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-background text-transparent'
                        )}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span className="sr-only">
                        {checked ? 'Checked' : 'Unchecked'}
                      </span>
                      <span
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border/40',
                          checked ? 'bg-background/60' : 'bg-secondary/30 opacity-60'
                        )}
                      >
                        <ProviderLogo providerId={provider.slug} size="sm" />
                      </span>
                      <span
                        className={cn(
                          'flex-1 truncate text-sm font-medium',
                          checked ? 'text-foreground' : 'text-muted-foreground'
                        )}
                      >
                        {provider.name}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {provider.cooldownDays}d
                      </span>
                      <span
                        className={cn(
                          'shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          checked
                            ? 'border-primary/30 bg-primary/10 text-foreground'
                            : 'border-border bg-background/50 text-muted-foreground'
                        )}
                      >
                        {checked ? 'On' : 'Off'}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Validation error */}
            {error && (
              <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive" role="alert">
                {error}
              </p>
            )}
          </form>
        </DialogBody>

        {/* ── Footer ─────────────────────────────────────────────────── */}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            size="dialog"
            className="w-full sm:w-auto"
            onClick={() => handleOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="add-gmail-form"
            size="dialog"
            className="w-full sm:w-auto"
            disabled={submitting}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEditing ? 'Save Changes' : 'Create Account'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
