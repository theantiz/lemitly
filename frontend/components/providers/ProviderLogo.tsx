import type { ComponentType, SVGProps } from 'react';
import { cn } from '@/lib/utils';
import { CodexLogo } from './logos/CodexLogo';
import { AntigravityLogo } from './logos/AntigravityLogo';
import { CursorLogo } from './logos/CursorLogo';

type LogoComponent = ComponentType<SVGProps<SVGSVGElement>>;

const LOGO_MAP: Record<string, LogoComponent> = {
  codex: CodexLogo as unknown as LogoComponent,
  antigravity: AntigravityLogo as unknown as LogoComponent,
  cursor: CursorLogo as unknown as LogoComponent,
};

const SIZE_CLASS = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
  xl: 'h-9 w-9',
} as const;

interface ProviderLogoProps {
  providerId: string;
  size?: keyof typeof SIZE_CLASS;
  className?: string;
}

function LogoFallback({ providerId, size }: { providerId: string; size: keyof typeof SIZE_CLASS }) {
  const code = providerId.slice(0, 2).toUpperCase();
  return (
    <span
      className={cn(
        SIZE_CLASS[size],
        'flex items-center justify-center font-mono text-xs font-bold tracking-tight text-primary-foreground bg-primary/20 rounded'
      )}
      aria-label={providerId}
    >
      {code}
    </span>
  );
}

/**
 * Renders the official brand logo for a provider based on its slug.
 * Unknown/custom providers fall back to a generic icon.
 *
 * To add a new provider:
 *   1. Add a logo component in components/providers/logos/
 *   2. Add a config entry in constants/providers.ts
 *   3. Import and register it in `LOGO_MAP` here
 */
export function ProviderLogo({
  providerId,
  size = 'md',
  className,
}: ProviderLogoProps) {
  const Logo = LOGO_MAP[providerId];

  if (!Logo) {
    return <LogoFallback providerId={providerId} size={size} />;
  }

  return (
    <Logo
      className={cn(SIZE_CLASS[size], className)}
      role="img"
    />
  );
}
