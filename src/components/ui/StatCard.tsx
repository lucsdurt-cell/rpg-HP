import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import { EMPTY_VALUE } from '@/utils/format';

export interface StatCardProps {
  label: string;
  value: ReactNode | null | undefined;
  icon?: ReactNode;
  hint?: string;
  className?: string;
}

export function StatCard({ label, value, icon, hint, className }: StatCardProps) {
  const empty = value === null || value === undefined || value === '';
  return (
    <div className={cn('flex min-w-0 items-center gap-3 rounded-ww border border-line bg-surface px-3 py-2', className)}>
      {icon && <span aria-hidden className="text-accent [&>svg]:size-4">{icon}</span>}
      <div className="min-w-0">
        <p className="truncate text-[0.7rem] uppercase tracking-wider text-ink-muted">{label}</p>
        <p className={cn('truncate font-medium', empty ? 'text-ink-muted' : 'text-ink')} title={hint}>
          {empty ? EMPTY_VALUE : value}
        </p>
      </div>
    </div>
  );
}
