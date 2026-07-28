import { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex min-h-dvh items-center justify-center overflow-x-hidden bg-background px-4"
      style={{
        paddingTop: 'max(2.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Grid pattern */}
      <div className="pointer-events-none absolute inset-0 bg-grid opacity-[0.6]" />

      {/* Gradient blur orbs — colorful, vibrant background */}
      <div className="pointer-events-none absolute -left-1/4 top-0 h-[500px] w-[500px] -translate-x-1/4 -translate-y-1/4 rounded-full bg-indigo-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-1/4 top-1/3 h-[450px] w-[450px] rounded-full bg-violet-500/10 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-[350px] w-[350px] -translate-x-1/2 translate-y-1/4 rounded-full bg-purple-500/8 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/4 h-[300px] w-[300px] -translate-x-1/2 rounded-full bg-fuchsia-500/6 blur-[100px]" />

      {/* Radial gradient overlay for depth */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,hsl(var(--background))_70%)]" />

      <div className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-2xl border border-border/80 bg-card/90 p-8 shadow-card backdrop-blur-sm">
          {children}
        </div>
      </div>
    </div>
  );
}
