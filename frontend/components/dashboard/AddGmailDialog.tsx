'use client';

import { useEffect, useState } from 'react';
import { Mail, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROVIDER_LIST } from '@/constants/providers';
import { ProviderLogo } from '@/components/providers/ProviderLogo';
import type { GmailAccount, NewGmailInput } from '@/types';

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
      <DialogContent className="w-full xs:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            {isEditing ? 'Edit Connectors' : 'Add Mail'}
          </DialogTitle>
          <DialogDescription>
            Choose the connectors this mail account should track.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="gmail-email">Email Address</Label>
            <Input
              id="gmail-email"
              type="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoFocus
              disabled={submitting || isEditing}
            />
          </div>

          <div className="space-y-2">
            <Label>Connectors</Label>
            <div className="grid gap-2">
              {PROVIDER_LIST.map((provider) => (
                <div
                  key={provider.slug}
                  className="flex items-center gap-3 rounded-lg border border-border bg-background/40 p-3 transition-colors hover:border-primary/40"
                >
                  <Checkbox
                    id={`connector-${provider.slug}`}
                    checked={selectedSlugs.includes(provider.slug)}
                    onCheckedChange={(checked) =>
                      toggleProvider(provider.slug, checked === true)
                    }
                    disabled={submitting}
                  />
                  <Label
                    htmlFor={`connector-${provider.slug}`}
                    className="flex min-w-0 flex-1 cursor-pointer items-center gap-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                      <ProviderLogo providerId={provider.slug} size="sm" />
                    </span>
                    <span className="flex-1 truncate text-sm font-medium">
                      {provider.name}
                    </span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {provider.cooldownDays} Days
                    </span>
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isEditing ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
