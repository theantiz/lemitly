'use client';

import { Bell, Settings, Activity } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { APP, USER } from '@/constants/app';
import type { GmailAccount } from '@/types';

interface TopNavProps {
  accounts?: GmailAccount[];
}

export function TopNav({ accounts = [] }: TopNavProps) {
  const coolingItems = accounts.flatMap((acc) =>
    acc.trackers
      .filter((t) => t.status === 'cooling' && t.restoreAt)
      .map((t) => ({
        id: t.id,
        email: acc.email,
        provider: t.provider.name,
        restoreAt: t.restoreAt!,
      }))
  ).sort((a, b) => new Date(a.restoreAt).getTime() - new Date(b.restoreAt).getTime());

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Left: logo */}
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary ring-1 ring-inset ring-primary/20">
            <Activity className="h-4 w-4" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold tracking-tight">{APP.name}</p>
          </div>
        </div>

        {/* Right: actions */}
        <div className="flex items-center gap-1.5">
          {/* Search affordance */}
          <div className="hidden items-center rounded-lg border border-border bg-secondary/50 px-3 py-1.5 text-xs text-muted-foreground md:flex">
            <span>Search</span>
            <kbd className="ml-2 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Notifications"
                className="relative"
              >
                <Bell className="h-4 w-4" />
                {coolingItems.length > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-primary ring-2 ring-background" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 p-0">
              <div className="border-b border-border px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Upcoming Cooldown Restores
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {coolingItems.length} service{coolingItems.length === 1 ? '' : 's'} cooling down
                </p>
              </div>
              <div className="max-h-64 overflow-y-auto divide-y divide-border/60">
                {coolingItems.length === 0 ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    All tracked services are currently available!
                  </div>
                ) : (
                  coolingItems.map((item) => (
                    <div key={item.id} className="p-3 text-xs">
                      <div className="flex items-center justify-between font-semibold">
                        <span>{item.provider}</span>
                        <span className="text-muted-foreground font-mono">
                          {new Date(item.restoreAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-muted-foreground">{item.email}</p>
                    </div>
                  ))
                )}
              </div>
            </DropdownMenuContent>
          </DropdownMenu>

          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Settings">
                  <Settings className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Settings</TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <Separator orientation="vertical" className="mx-1 h-6" />

          <Avatar className="h-8 w-8 rounded-lg border border-border">
            <AvatarFallback className="rounded-lg bg-secondary text-xs font-semibold text-foreground">
              {USER.initials}
            </AvatarFallback>
          </Avatar>
        </div>
      </div>
    </header>
  );
}
