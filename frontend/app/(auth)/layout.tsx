import { ReactNode } from 'react';

/**
 * Auth layout — login/register/forgot-password pages.
 *
 * CENTERING STRATEGY (Capacitor WebView compatible):
 * ─────────────────────────────────────────────────
 * We use `position: fixed; inset: 0` on the wrapper instead of
 * `height: 100dvh`.  This is the most reliable cross-platform approach:
 *  • Works in WKWebView (iOS 14+)
 *  • Works in Android WebView
 *  • Works in desktop browsers
 *  • Not affected by dynamic viewport units support
 *  • Not affected by the browser chrome expanding/collapsing
 *
 * The card itself is `position: relative; z-index: 10` so it renders
 * above the background decorations which are `position: absolute`.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflowY: 'auto',
        overflowX: 'hidden',
        // Safe-area insets for notch / Dynamic Island / home indicator
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1rem, env(safe-area-inset-left))',
        paddingRight: 'max(1rem, env(safe-area-inset-right))',
        backgroundColor: 'hsl(var(--background))',
      }}
    >
      {/* Grid pattern */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-50" />

      {/* Gradient orbs */}
      <div className="pointer-events-none absolute -left-1/4 top-0 h-[500px] w-[500px] -translate-x-1/4 -translate-y-1/4 rounded-full bg-indigo-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-1/4 top-1/3 h-[450px] w-[450px] rounded-full bg-violet-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-[350px] w-[350px] -translate-x-1/2 translate-y-1/4 rounded-full bg-purple-500/8 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/4 h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-fuchsia-500/6 blur-[100px]" />

      {/* Radial vignette */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,hsl(var(--background))_70%)]" />

      {/* Auth card — centered, never touches edges */}
      <div className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-2xl border border-border/80 bg-card/90 p-6 shadow-card backdrop-blur-sm sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}
