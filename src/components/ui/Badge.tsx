import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export type BadgeTone = 'neutral' | 'accent' | 'arcane' | 'mystic' | 'success' | 'warning' | 'danger' | 'demo';

const TONES: Record<BadgeTone, string> = {
  neutral: 'border-line text-ink-muted',
  accent: 'border-accent/60 text-accent-strong',
  arcane: 'border-arcane/60 text-arcane',
  mystic: 'border-mystic/60 text-mystic',
  success: 'border-success/60 text-success',
  warning: 'border-warning/60 text-warning',
  danger: 'border-danger/60 text-danger',
  demo: 'border-arcane bg-arcane/20 text-ink',
};

export interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: ReactNode;
  className?: string;
  title?: string;
}

export function Badge({ children, tone = 'neutral', icon, className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[0.7rem] font-semibold uppercase tracking-wider',
        TONES[tone],
        className,
      )}
    >
      {icon && <span aria-hidden className="[&>svg]:size-3">{icon}</span>}
      {children}
    </span>
  );
}
