import { ReactNode } from 'react';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden bg-background">
      <div className="relative w-full max-w-md p-6 z-10">
        <div className="bg-card border border-border rounded-xl p-8 shadow-card">
          {children}
        </div>
      </div>
    </div>
  );
}
