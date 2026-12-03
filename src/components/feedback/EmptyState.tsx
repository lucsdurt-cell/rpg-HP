import type { ReactNode } from 'react';
import { Feather } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface EmptyStateProps {
  title: string;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({ title, description, icon, action, compact = false, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-1.5 py-3' : 'gap-3 rounded-ww border border-dashed border-line px-6 py-10',
        className,
      )}
    >
      {!compact && (
        <span aria-hidden className="text-accent/70 [&>svg]:size-8">
          {icon ?? <Feather />}
        </span>
      )}
      <p className={cn('text-ink', compact ? 'text-sm' : 'font-display text-lg')}>{title}</p>
      {description && <div className={cn('max-w-md text-ink-muted', compact ? 'text-xs' : 'text-sm')}>{description}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
