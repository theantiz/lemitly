import Link from 'next/link';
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
        <span className="text-lg font-semibold tracking-tight text-foreground">{APP.name}</span>
      </div>
      {showTagline && (
        <p className="text-xs text-muted-foreground">{APP.tagline}</p>
      )}
    </Link>
  );
}
