'use client';

import { Plus, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DashboardHeaderProps {
  onAddGmail: () => void;
  onAddManual: () => void;
}

export function DashboardHeader({
  onAddGmail,
  onAddManual,
}: DashboardHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Manage your AI rate limits across accounts.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" onClick={onAddManual}>
          <SlidersHorizontal className="h-4 w-4" />
          Add Manual
        </Button>
        <Button onClick={onAddGmail}>
          <Plus className="h-4 w-4" />
          Add Gmail
        </Button>
      </div>
    </div>
  );
}
