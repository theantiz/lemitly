import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthFooterLinkProps {
  href: string;
  children: React.ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export function AuthFooterLink({ href, children, icon: Icon, className }: AuthFooterLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground',
        className
      )}
    >
      {Icon && <Icon className="h-4 w-4" strokeWidth={2} />}
      {children}
    </Link>
  );
}
