'use client';

import { useState } from 'react';
import { SlidersHorizontal, Loader2 } from 'lucide-react';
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
import type { NewManualInput } from '@/types';

interface AddManualDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (input: NewManualInput) => Promise<void>;
}

export function AddManualDialog({
  open,
  onOpenChange,
  onCreate,
}: AddManualDialogProps) {
  const [providerName, setProviderName] = useState('');
  const [email, setEmail] = useState('');
  const [duration, setDuration] = useState('30');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = providerName.trim();
    const mail = email.trim();
    const dur = parseInt(duration, 10);

    if (!name) {
      setError('Provider name is required.');
      return;
    }
    if (!mail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      setError('Enter a valid email address.');
      return;
    }
    if (Number.isNaN(dur) || dur <= 0) {
      setError('Duration must be a positive number of days.');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      await onCreate({ providerName: name, email: mail, duration: dur });
      reset();
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setProviderName('');
    setEmail('');
    setDuration('30');
    setError(null);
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
              <SlidersHorizontal className="h-4 w-4 text-primary" />
            </span>
            <DialogTitle>Add Manual Tracker</DialogTitle>
          </div>
          <DialogDescription className="mt-1">
            Track a custom provider with a manual cooldown window.
          </DialogDescription>
        </DialogHeader>

        {/* ── Scrollable body ────────────────────────────────────────── */}
        <DialogBody>
          <form id="add-manual-form" onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <Label
                htmlFor="manual-provider"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Provider Name
              </Label>
              <Input
                id="manual-provider"
                placeholder="e.g. OpenAI Codex Free tier"
                value={providerName}
                onChange={(e) => setProviderName(e.target.value)}
                autoFocus
                disabled={submitting}
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="manual-email"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Email
              </Label>
              <Input
                id="manual-email"
                type="email"
                placeholder="you@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                className="h-11"
              />
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="manual-duration"
                className="text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              >
                Cooldown Duration (days)
              </Label>
              <Input
                id="manual-duration"
                type="number"
                min={1}
                placeholder="30"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                disabled={submitting}
                className="h-11"
              />
            </div>

            {/* Validation error */}
            {error && (
              <p
                className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive"
                role="alert"
              >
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
            form="add-manual-form"
            size="dialog"
            className="w-full sm:w-auto"
            disabled={submitting}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Create Tracker
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
