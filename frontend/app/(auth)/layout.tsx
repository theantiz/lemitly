import { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="fixed inset-0 grid w-full place-items-center overflow-y-auto overflow-x-hidden bg-background"
      style={{
        // Safe-area-aware padding on all sides for Capacitor / iPhone notch
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle grid pattern */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.5]" />

      {/* Radial vignette for depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,hsl(var(--background))_70%)]" />

      {/* Auth card — centered, responsive width, never touches edges */}
      <div className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-2xl border border-border/80 bg-card/90 p-6 shadow-card backdrop-blur-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
