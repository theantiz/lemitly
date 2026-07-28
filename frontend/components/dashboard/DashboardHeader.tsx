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
      <div className="flex flex-col gap-2 xs:flex-row">
        <Button variant="outline" onClick={onAddManual} className="min-h-[48px] w-full xs:w-auto">
          <SlidersHorizontal className="h-4 w-4" />
          Add Manual
        </Button>
        <Button onClick={onAddGmail} className="min-h-[48px] w-full xs:w-auto">
          <Plus className="h-4 w-4" />
          Add Mail
        </Button>
      </div>
    </div>
  );
}
