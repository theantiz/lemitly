import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AuthPageHeaderProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  className?: string;
  centered?: boolean;
}

export function AuthPageHeader({
  icon: Icon,
  title,
  description,
  className,
  centered = true,
}: AuthPageHeaderProps) {
  return (
    <div className={cn('space-y-4', centered && 'text-center', className)}>
      {Icon && (
        <div
          className={cn(
            'flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-secondary/80',
            centered && 'mx-auto'
          )}
        >
          <Icon className="h-5 w-5 text-foreground" strokeWidth={2} />
        </div>
      )}
      <div className="space-y-1.5">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
