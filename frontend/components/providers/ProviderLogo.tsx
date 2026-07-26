'use client';

import { lazy, Suspense, type ComponentType, type SVGProps } from 'react';
import { Boxes } from 'lucide-react';
import { cn } from '@/lib/utils';

const CodexLogo = lazy(() =>
  import('./logos/CodexLogo').then((m) => ({ default: m.CodexLogo }))
);
const AntigravityLogo = lazy(() =>
  import('./logos/AntigravityLogo').then((m) => ({
    default: m.AntigravityLogo,
  }))
);

type LogoComponent = ComponentType<SVGProps<SVGSVGElement>>;

const LOGO_MAP: Record<string, LogoComponent> = {
  codex: CodexLogo as unknown as LogoComponent,
  antigravity: AntigravityLogo as unknown as LogoComponent,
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

function LogoFallback({ size }: { size: keyof typeof SIZE_CLASS }) {
  return (
    <Boxes
      className={cn(SIZE_CLASS[size], 'text-muted-foreground')}
      aria-hidden="true"
    />
  );
}

/**
 * Renders the official brand logo for a provider based on its slug.
 * Logos are lazy-loaded code-split chunks so they don't bloat the main bundle.
 * Unknown/custom providers fall back to a generic icon.
 *
 * To add a new provider:
 *   1. Add a logo component in components/providers/logos/
 *   2. Add a config entry in constants/providers.ts
 *   3. Register the lazy import here
 */
export function ProviderLogo({
  providerId,
  size = 'md',
  className,
}: ProviderLogoProps) {
  const Logo = LOGO_MAP[providerId];

  if (!Logo) {
    return <LogoFallback size={size} />;
  }

  return (
    <Suspense fallback={<LogoFallback size={size} />}>
      <Logo
        className={cn(SIZE_CLASS[size], className)}
        role="img"
      />
    </Suspense>
  );
}
