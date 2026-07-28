'use client';
import { useState } from 'react';

import { Bell, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { APP } from '@/constants/app';
import { useAuth } from '@/lib/auth/useAuth';
import type { GmailAccount } from '@/types';
import { ChangePasswordDialog } from '@/components/auth/ChangePasswordDialog';

interface TopNavProps {
  accounts?: GmailAccount[];
}

export function TopNav({ accounts = [] }: TopNavProps) {
  const { user, logout } = useAuth();
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  const coolingItems = accounts.flatMap((acc) =>
    acc.trackers
      .filter((t) => {
        if (t.status !== 'cooling' || !t.restoreAt) return false;
        const restoreTime = new Date(t.restoreAt).getTime();
        const twoDaysFromNow = Date.now() + 2 * 24 * 60 * 60 * 1000;
        return restoreTime <= twoDaysFromNow;
      })
      .map((t) => ({
        id: t.id,
        email: acc.email,
        provider: t.provider.name,
        restoreAt: t.restoreAt!,
      }))
  ).sort((a, b) => new Date(a.restoreAt).getTime() - new Date(b.restoreAt).getTime());

  // Generate initials from user email or default
  const getInitials = (email?: string) => {
    if (!email) return 'U';
    const parts = email.split('@')[0].split('.');
    if (parts.length > 1) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return email.substring(0, 2).toUpperCase();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/80 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: brand — min-w-0 prevents it from pushing icons off-screen */}
        <div className="flex min-w-0 items-center">
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold tracking-tight">{APP.name}</p>
          </div>
        </div>

        {/* Right: actions — shrink-0 so icons are never cropped */}
        <div className="flex shrink-0 items-center gap-1.5">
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
              <div className="max-h-[50dvh] overflow-y-auto divide-y divide-border/60">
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

          <Separator orientation="vertical" className="mx-1 h-6" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                <Avatar className="h-8 w-8 rounded-lg border border-border">
                  <AvatarFallback className="rounded-lg bg-secondary text-xs font-semibold text-foreground">
                    {getInitials(user?.email)}
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56" align="end" forceMount>
              <div className="flex flex-col space-y-1 p-2">
                <p className="text-sm font-medium leading-none truncate">
                  {user?.email}
                </p>
                <p className="text-xs leading-none text-muted-foreground">
                  Signed in
                </p>
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setIsChangePasswordOpen(true)} className="cursor-pointer">
                <span>Change Password</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={logout} className="text-red-500 focus:bg-red-500/10 focus:text-red-500 cursor-pointer">
                <LogOut className="mr-2 h-4 w-4" />
                <span>Log out</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <ChangePasswordDialog 
        open={isChangePasswordOpen} 
        onOpenChange={setIsChangePasswordOpen} 
      />
    </header>
  );
}
