'use client';

import { useEffect, ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/useAuth';
import { cn } from '@/lib/utils';

interface AuthGuardProps {
  children: ReactNode;
}

/** Pulsing skeleton block */
function Bone({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-white/[0.05]',
        className
      )}
    />
  );
}

/** Full-screen skeleton that mirrors the dashboard layout */
function AppSkeleton() {
  return (
    <div className="min-h-dvh bg-background">
      {/* Top Nav skeleton */}
      <div className="sticky top-0 z-40 border-b border-border/40 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Bone className="h-7 w-24" />
          <div className="flex items-center gap-2">
            <Bone className="h-8 w-8 rounded-full" />
            <Bone className="h-8 w-20 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Main content skeleton */}
      <main className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 md:py-10">
        {/* Header row */}
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Bone className="h-7 w-36" />
            <Bone className="h-4 w-52" />
          </div>
          <div className="flex gap-2">
            <Bone className="h-10 w-24 rounded-xl" />
            <Bone className="h-10 w-10 rounded-xl" />
          </div>
        </div>

        {/* Stat cards row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="rounded-2xl border border-border/40 bg-card/60 p-4 space-y-3">
              <Bone className="h-3 w-16" />
              <Bone className="h-8 w-10" />
              <Bone className="h-3 w-20" />
            </div>
          ))}
        </div>

        {/* Search + filter bar */}
        <div className="flex gap-2">
          <Bone className="h-10 flex-1 rounded-xl" />
          <Bone className="h-10 w-24 rounded-xl" />
          <Bone className="h-10 w-24 rounded-xl" />
        </div>

        {/* Account cards */}
        {[...Array(2)].map((_, i) => (
          <div key={i} className="rounded-2xl border border-border/40 bg-card/60 p-4 space-y-4">
            {/* Account header */}
            <div className="flex items-center gap-3">
              <Bone className="h-9 w-9 rounded-xl" />
              <div className="flex-1 space-y-1.5">
                <Bone className="h-4 w-40" />
                <Bone className="h-3 w-28" />
              </div>
              <Bone className="h-8 w-20 rounded-lg" />
            </div>

            {/* Tracker rows */}
            {[...Array(3)].map((_, j) => (
              <div key={j} className="flex items-center gap-3 rounded-xl border border-border/30 bg-secondary/20 px-4 py-3">
                <Bone className="h-8 w-8 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Bone className="h-4 w-32" />
                  <Bone className="h-3 w-24" />
                </div>
                <Bone className="h-7 w-20 rounded-full" />
                <Bone className="h-8 w-8 rounded-lg" />
              </div>
            ))}
          </div>
        ))}
      </main>
    </div>
  );
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated &&
      !pathname.startsWith('/login') &&
      !pathname.startsWith('/register') &&
      !pathname.startsWith('/forgot-password') &&
      !pathname.startsWith('/reset-password')) {
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router, pathname]);

  if (isLoading) {
    return <AppSkeleton />;
  }

  if (!isAuthenticated &&
    !pathname.startsWith('/login') &&
    !pathname.startsWith('/register') &&
    !pathname.startsWith('/forgot-password') &&
    !pathname.startsWith('/reset-password')) {
    return null;
  }

  return <>{children}</>;
}
