import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

/** Agrupamento visual de campos dentro de uma seção do assistente. */
export function FormSection({ title, description, children, actions, className }: { title: string; description?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-4 border-t border-line/60 pt-5 first:border-t-0 first:pt-0', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-sm uppercase tracking-[0.18em] text-accent">{title}</h3>
          {description && <p className="mt-1 text-xs leading-relaxed text-ink-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}
