'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Loader2 } from 'lucide-react';
import { addDays } from 'date-fns';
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
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Calendar as CalendarPicker } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { ProviderLogo } from '@/components/providers/ProviderLogo';
import {
  formatDateTime,
  combineDateAndTime,
  toLocalTimeInputValue,
} from '@/lib/tracker-utils';
import { format } from 'date-fns';
import type { ServiceTracker } from '@/types';
import { cn } from '@/lib/utils';

type PresetOption = 'just-now' | 'yesterday' | '2-days' | '3-days' | 'custom';

const PRESETS: { value: PresetOption; label: string }[] = [
  { value: 'just-now', label: 'Just Now' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '2-days', label: '2 Days Ago' },
  { value: '3-days', label: '3 Days Ago' },
  { value: 'custom', label: 'Custom Date & Time' },
];

interface CooldownDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tracker: ServiceTracker | null;
  /** "start" when no cooldown is active, "edit" when modifying an existing one. */
  mode: 'start' | 'edit';
  /** Receives the chosen hit-at timestamp. The backend calculates restore_at. */
  onConfirm: (lastLimitHitAt: string) => Promise<void>;
}

export function CooldownDialog({
  open,
  onOpenChange,
  tracker,
  mode,
  onConfirm,
}: CooldownDialogProps) {
  const [preset, setPreset] = useState<PresetOption>('just-now');
  const [customDate, setCustomDate] = useState<Date>(new Date());
  const [customTime, setCustomTime] = useState<string>(
    toLocalTimeInputValue(new Date())
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill fields when opening.
  useEffect(() => {
    if (!open || !tracker) return;
    if (mode === 'edit' && tracker.lastLimitHitAt) {
      const existing = new Date(tracker.lastLimitHitAt);
      setPreset('custom');
      setCustomDate(existing);
      setCustomTime(toLocalTimeInputValue(existing));
    } else {
      setPreset('just-now');
      const now = new Date();
      setCustomDate(now);
      setCustomTime(toLocalTimeInputValue(now));
    }
  }, [open, mode, tracker]);

  const resolvedHitAt = useMemo(() => {
    const now = new Date();
    switch (preset) {
      case 'just-now':
        return now;
      case 'yesterday': {
        const d = new Date(now);
        d.setDate(d.getDate() - 1);
        return d;
      }
      case '2-days': {
        const d = new Date(now);
        d.setDate(d.getDate() - 2);
        return d;
      }
      case '3-days': {
        const d = new Date(now);
        d.setDate(d.getDate() - 3);
        return d;
      }
      case 'custom':
        return combineDateAndTime(customDate, customTime);
    }
  }, [preset, customDate, customTime]);

  // Local preview only — the backend is the source of truth for restore_at.
  const previewRestore = useMemo(() => {
    if (!tracker) return new Date();
    return addDays(resolvedHitAt, tracker.cooldownDays);
  }, [resolvedHitAt, tracker]);

  if (!tracker) return null;

  const isEdit = mode === 'edit';

  async function handleConfirm() {
    setSubmitting(true);
    try {
      await onConfirm(resolvedHitAt.toISOString());
      onOpenChange(false);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !submitting && onOpenChange(o)}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit Cooldown' : 'Start Cooldown'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Adjust when you hit the rate limit to recalculate the restore time.'
              : 'Record when you hit the rate limit and we\u2019ll calculate the restore time.'}
          </DialogDescription>
        </DialogHeader>

        {/* Provider + email summary */}
        <div className="flex items-center gap-3 rounded-xl border border-border bg-background/40 p-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-secondary text-foreground">
            <ProviderLogo providerId={tracker.provider.id} size="md" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{tracker.provider.name}</p>
            <p className="truncate text-xs text-muted-foreground">{tracker.email}</p>
          </div>
        </div>

        <div className="space-y-2">
          <Label>When did you hit the rate limit?</Label>
          <RadioGroup
            value={preset}
            onValueChange={(v) => setPreset(v as PresetOption)}
            className="gap-1.5"
            disabled={submitting}
          >
            {PRESETS.map((opt) => (
              <label
                key={opt.value}
                htmlFor={`preset-${opt.value}`}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg border p-2.5 text-sm transition-colors',
                  preset === opt.value
                    ? 'border-primary/40 bg-primary/5'
                    : 'border-border bg-background/40 hover:bg-background/70'
                )}
              >
                <RadioGroupItem id={`preset-${opt.value}`} value={opt.value} />
                {opt.label}
              </label>
            ))}
          </RadioGroup>
        </div>

        {/* Custom date + time picker */}
        {preset === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="cooldown-date">Date</Label>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    id="cooldown-date"
                    variant="outline"
                    className="w-full justify-start font-normal"
                    disabled={submitting}
                  >
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    {format(customDate, 'MMM d, yyyy')}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarPicker
                    mode="single"
                    selected={customDate}
                    onSelect={(d) => {
                      if (d) {
                        setCustomDate(d);
                        setCalendarOpen(false);
                      }
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cooldown-time">Time</Label>
              <div className="relative">
                <Clock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="cooldown-time"
                  type="time"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  className="pl-9"
                  disabled={submitting}
                />
              </div>
            </div>
          </div>
        )}

        {/* Estimated restore date */}
        <div className="rounded-lg border border-border/60 bg-background/30 px-3 py-2.5">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
            Estimated Restore Date
          </p>
          <p className="mt-0.5 text-sm font-medium">
            {formatDateTime(previewRestore.toISOString())}
          </p>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={submitting}>
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isEdit ? 'Save' : 'Start Cooldown'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
