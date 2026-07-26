import { ReactNode } from 'react';
import { AppLogo } from '@/components/auth/AppLogo';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4 py-10">
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.35]" />
      <div className="pointer-events-none absolute left-1/2 top-0 h-[420px] w-[640px] -translate-x-1/2 rounded-full bg-primary/[0.04] blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 h-[280px] w-[480px] -translate-x-1/2 translate-y-1/3 rounded-full bg-muted/20 blur-3xl" />

      <div className="relative z-10 w-full max-w-[420px]">
        <div className="mb-8 flex justify-center">
          <AppLogo />
        </div>

        <div className="rounded-2xl border border-border/80 bg-card/90 p-8 shadow-card backdrop-blur-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
