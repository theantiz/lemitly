import Link from 'next/link';
import { Timer } from 'lucide-react';
import { APP } from '@/constants/app';
import { cn } from '@/lib/utils';

interface AppLogoProps {
  className?: string;
  showTagline?: boolean;
}

export function AppLogo({ className, showTagline = false }: AppLogoProps) {
  return (
    <Link
      href="/login"
      className={cn('group inline-flex flex-col items-center gap-2 transition-opacity hover:opacity-90', className)}
    >
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-secondary shadow-sm transition-colors group-hover:border-border/80">
          <Timer className="h-4.5 w-4.5 text-foreground" strokeWidth={2.25} />
        </div>
        <span className="text-lg font-semibold tracking-tight text-foreground">{APP.name}</span>
      </div>
      {showTagline && (
        <p className="text-xs text-muted-foreground">{APP.tagline}</p>
      )}
    </Link>
  );
}
