'use client';

import { useState } from 'react';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PROVIDER_LIST } from '@/constants/providers';
import { ProviderLogo } from '@/components/providers/ProviderLogo';

interface AddGmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (email: string) => Promise<void>;
}

export function AddGmailDialog({
  open,
  onOpenChange,
  onCreate,
}: AddGmailDialogProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
    setError(null);
    setSubmitting(true);
    try {
      await onCreate(trimmed);
      reset();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setEmail('');
    setError(null);
  }

  function handleOpenChange(next: boolean) {
    if (!next) reset();
    if (!submitting) onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            Add Gmail
          </DialogTitle>
          <DialogDescription>
            Connect a Gmail account and we&apos;ll create default trackers for
            each provider.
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
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label>Automatically created</Label>
            <div className="grid gap-2">
              {PROVIDER_LIST.map((provider) => (
                <div
                  key={provider.slug}
                  className="flex cursor-default items-center gap-3 rounded-lg border border-border bg-background/40 p-3"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary text-foreground">
                    <ProviderLogo providerId={provider.slug} size="sm" />
                  </span>
                  <span className="flex-1 text-sm font-medium">
                    {provider.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {provider.cooldownDays} Days
                  </span>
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
              Create
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
