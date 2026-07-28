import { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    /*
     * h-dvh + overflow-y-auto = exact viewport height, scrollable if content overflows.
     * This is the critical fix for Capacitor WebView where min-h-dvh only grows
     * to content size and the flex centering doesn't work.
     *
     * Safe-area padding keeps content away from Dynamic Island / notch / home indicator.
     */
    <div
      className="relative flex h-dvh w-full items-center justify-center overflow-y-auto overflow-x-hidden bg-background"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
      }}
    >
      {/* Subtle grid pattern */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.5]" />

      {/* Gradient blur orbs */}
      <div className="pointer-events-none absolute -left-1/4 top-0 h-[500px] w-[500px] -translate-x-1/4 -translate-y-1/4 rounded-full bg-indigo-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-1/4 top-1/3 h-[450px] w-[450px] rounded-full bg-violet-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-[350px] w-[350px] -translate-x-1/2 translate-y-1/4 rounded-full bg-purple-500/8 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/4 h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-fuchsia-500/6 blur-[100px]" />

      {/* Radial vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,hsl(var(--background))_70%)]" />

      {/* Auth card — max-width 420px, never touches screen edges */}
      <div className="relative z-10 my-auto w-full max-w-[420px]">
        <div className="rounded-2xl border border-border/80 bg-card/90 p-6 shadow-card backdrop-blur-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
