import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface SectionHeaderProps {
  title: string;
  eyebrow?: string;
  description?: ReactNode;
  actions?: ReactNode;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}

export function SectionHeader({ title, eyebrow, description, actions, as: Tag = 'h2', className }: SectionHeaderProps) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>}
        <Tag
          className={cn(
            'font-display text-ink',
            Tag === 'h1' ? 'text-2xl sm:text-3xl' : Tag === 'h2' ? 'text-xl sm:text-2xl' : 'text-lg',
          )}
        >
          {title}
        </Tag>
        {description && <div className="mt-1 max-w-prose text-ink-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
