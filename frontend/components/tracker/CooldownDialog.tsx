'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Loader2 } from 'lucide-react';
import { addDays, subDays } from 'date-fns';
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

type PresetOption = 'standard' | 'tomorrow' | 'in-2-days' | 'custom';

interface CooldownDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tracker: ServiceTracker | null;
  /** "start" when no cooldown is active, "edit" when modifying an existing one. */
  mode: 'start' | 'edit';
  /** Receives the chosen hit-at timestamp. The backend calculates restore_at. */
  onConfirm: (lastLimitHitAt: string) => Promise<void>;
}

const PRESETS = [
  { value: 'standard' as PresetOption, label: (days: number) => `Standard (In ${days} days)` },
  { value: 'tomorrow' as PresetOption, label: () => 'Tomorrow' },
  { value: 'in-2-days' as PresetOption, label: () => 'In 2 days' },
  { value: 'custom' as PresetOption, label: () => 'Custom date & time' },
];

export function CooldownDialog({
  open,
  onOpenChange,
  tracker,
  mode,
  onConfirm,
}: CooldownDialogProps) {
  const [preset, setPreset] = useState<PresetOption>('standard');
  const [customDate, setCustomDate] = useState<Date>(new Date());
  const [customTime, setCustomTime] = useState<string>(
    toLocalTimeInputValue(new Date())
  );
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Pre-fill fields when opening.
  useEffect(() => {
    if (!open || !tracker) return;
    if (mode === 'edit' && tracker.restoreAt) {
      const existing = new Date(tracker.restoreAt);
      setPreset('custom');
      setCustomDate(existing);
      setCustomTime(toLocalTimeInputValue(existing));
    } else {
      setPreset('standard');
      const standardRestore = addDays(new Date(), tracker.cooldownDays);
      setCustomDate(standardRestore);
      setCustomTime(toLocalTimeInputValue(standardRestore));
    }
  }, [open, mode, tracker]);

  const resolvedRestoreAt = useMemo(() => {
    const now = new Date();
    if (!tracker) return now;

    switch (preset) {
      case 'standard':
        return addDays(now, tracker.cooldownDays);
      case 'tomorrow':
        return addDays(now, 1);
      case 'in-2-days':
        return addDays(now, 2);
      case 'custom':
        return combineDateAndTime(customDate, customTime);
      default:
        return addDays(now, tracker.cooldownDays);
    }
  }, [preset, customDate, customTime, tracker]);

  // The backend calculates restore_at = hit_at + cooldownDays.
  // So we send a hit_at that produces the desired restore_at.
  const resolvedHitAt = useMemo(() => {
    if (!tracker) return new Date();
    return subDays(resolvedRestoreAt, tracker.cooldownDays);
  }, [resolvedRestoreAt, tracker]);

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
      <DialogContent>
        {/* ── Header ─────────────────────────────────────────────────── */}
        <DialogHeader>
          <DialogTitle>
            {isEdit ? 'Edit Cooldown' : 'Start Cooldown'}
          </DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Adjust when the cooldown ends.'
              : "Enter when the cooldown ends and we'll track it for you."}
          </DialogDescription>
        </DialogHeader>

        {/* ── Scrollable body ────────────────────────────────────────── */}
        <DialogBody className="space-y-5">
          {/* Provider + email card */}
          <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-secondary/30 p-3.5 transition-colors hover:bg-secondary/50">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background/60 shadow-sm border border-border/40">
              <ProviderLogo providerId={tracker.provider.id} size="md" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {tracker.provider.name}
              </p>
              <p className="truncate text-xs text-muted-foreground mt-0.5">
                {tracker.email}
              </p>
            </div>
          </div>

          {/* Cooldown preset selection */}
          <div className="space-y-2.5">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              When will the cooldown end?
            </Label>
            <RadioGroup
              value={preset}
              onValueChange={(v) => setPreset(v as PresetOption)}
              className="gap-2"
              disabled={submitting}
            >
              {PRESETS.map((opt) => {
                const label =
                  opt.value === 'standard'
                    ? opt.label(tracker.cooldownDays)
                    : opt.label(0);
                return (
                  <label
                    key={opt.value}
                    htmlFor={`preset-${opt.value}`}
                    className={cn(
                      // Base
                      'flex min-h-[56px] cursor-pointer items-center gap-3.5',
                      'rounded-xl border px-4 py-3 text-sm transition-all',
                      // Unselected
                      preset !== opt.value &&
                        'border-border/50 bg-secondary/20 hover:bg-secondary/40 hover:border-border',
                      // Selected
                      preset === opt.value &&
                        'border-primary/40 bg-primary/8 shadow-sm',
                      // Disabled
                      submitting && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    <RadioGroupItem
                      id={`preset-${opt.value}`}
                      value={opt.value}
                      className="shrink-0"
                    />
                    <span
                      className={cn(
                        'font-medium',
                        preset === opt.value
                          ? 'text-foreground'
                          : 'text-muted-foreground'
                      )}
                    >
                      {label}
                    </span>
                  </label>
                );
              })}
            </RadioGroup>
          </div>

          {/* Custom date + time — stack on mobile, 2-col on desktop */}
          {preset === 'custom' && (
            <div className="grid w-full max-w-full grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-2">
                <Label
                  htmlFor="cooldown-date"
                  className="block max-w-full text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Date
                </Label>
                <Popover open={calendarOpen} onOpenChange={setCalendarOpen} modal={false}>
                  <PopoverTrigger asChild>
                    <Button
                      id="cooldown-date"
                      variant="outline"
                      className="h-11 w-full min-w-0 justify-start gap-2.5 overflow-hidden font-normal text-sm"
                      disabled={submitting}
                    >
                      <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
                      <span className="min-w-0 truncate">
                        {format(customDate, 'MMM d, yyyy')}
                      </span>
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent
                    className="w-auto p-0"
                    align="start"
                    sideOffset={8}
                    onOpenAutoFocus={(e) => e.preventDefault()}
                  >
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

              <div className="min-w-0 space-y-2">
                <Label
                  htmlFor="cooldown-time"
                  className="block max-w-full text-xs font-semibold uppercase tracking-wider text-muted-foreground"
                >
                  Time
                </Label>
                <div className="flex h-11 w-full min-w-0 items-center gap-2.5 rounded-md border border-input bg-background px-3 py-2 focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background">
                  <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <Input
                    id="cooldown-time"
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="h-auto min-w-0 flex-1 border-0 bg-transparent px-0 py-0 focus-visible:ring-0 focus-visible:ring-offset-0"
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Estimated restore date card */}
          <div className="rounded-xl border border-border/40 bg-secondary/20 px-4 py-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Estimated Restore Date
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {formatDateTime(resolvedRestoreAt.toISOString())}
            </p>
          </div>
        </DialogBody>

        {/* ── Footer ─────────────────────────────────────────────────── */}
        <DialogFooter>
          <Button
            variant="outline"
            size="dialog"
            className="w-full sm:w-auto"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            size="dialog"
            className="w-full sm:w-auto"
            onClick={handleConfirm}
            disabled={submitting}
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? 'Save Changes' : 'Start Cooldown'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
