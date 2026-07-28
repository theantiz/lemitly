'use client';

import { useState } from 'react';
import { SlidersHorizontal, Loader2 } from 'lucide-react';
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
      <DialogContent className="w-full xs:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" />
            Add Manual Tracker
          </DialogTitle>
          <DialogDescription>
            Track a custom provider with a manual cooldown window.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="manual-provider">Provider Name</Label>
            <Input
              id="manual-provider"
              placeholder="e.g. OpenAI Codex Free tier"
              value={providerName}
              onChange={(e) => setProviderName(e.target.value)}
              autoFocus
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-email">Email</Label>
            <Input
              id="manual-email"
              type="email"
              placeholder="you@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="manual-duration">Cooldown (days)</Label>
            <Input
              id="manual-duration"
              type="number"
              min={1}
              placeholder="30"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              disabled={submitting}
            />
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
