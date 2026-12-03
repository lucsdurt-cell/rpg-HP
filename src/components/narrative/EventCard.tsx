import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface EventCardProps {
  title: string;
  children: ReactNode;
  /** Rótulo textual do tipo de bloco (anunciado e visível). */
  kindLabel: string;
  icon: ReactNode;
  tone?: 'accent' | 'arcane' | 'mystic' | 'restore' | 'danger' | 'neutral';
  className?: string;
}

const TONES = {
  accent: 'border-accent/50 [--tone:var(--ww-accent)]',
  arcane: 'border-arcane/50 [--tone:var(--ww-arcane)]',
  mystic: 'border-mystic/50 [--tone:var(--ww-mystic)]',
  restore: 'border-restore/50 [--tone:var(--ww-restore)]',
  danger: 'border-danger/50 [--tone:var(--ww-danger)]',
  neutral: 'border-line [--tone:var(--ww-text-muted)]',
} as const;

/**
 * Cartão base para blocos destacados da narrativa (evento, resultado,
 * descoberta, conquista, relatório). Usa fonte de interface para separar
 * informação mecânica do texto literário.
 */
export function EventCard({ title, children, kindLabel, icon, tone = 'accent', className }: EventCardProps) {
  return (
    <aside
      aria-label={`${kindLabel}: ${title}`}
      className={cn('my-5 rounded-ww border bg-surface-raised/50 px-4 py-3 font-ui text-[0.95rem] leading-relaxed', TONES[tone], className)}
    >
      <div className="mb-1 flex items-center gap-2">
        <span aria-hidden className="text-[var(--tone)] [&>svg]:size-4">{icon}</span>
        <span className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-[var(--tone)]">{kindLabel}</span>
      </div>
      <p className="font-semibold text-ink">{title}</p>
      <div className="mt-1 text-ink-muted">{children}</div>
    </aside>
  );
}
