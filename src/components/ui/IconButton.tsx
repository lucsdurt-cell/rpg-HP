import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/utils/cn';

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'children'> {
  /** Rótulo acessível obrigatório (botões só com ícone). */
  label: string;
  icon: ReactNode;
  size?: 'sm' | 'md';
  active?: boolean;
}

export function IconButton({ label, icon, size = 'md', active, className, type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-ww border transition-colors duration-150',
        'disabled:opacity-disabled disabled:pointer-events-none',
        size === 'sm' ? 'size-8' : 'size-10',
        active
          ? 'border-accent/70 bg-accent/15 text-accent-strong'
          : 'border-transparent text-ink-muted hover:border-line hover:bg-surface-raised hover:text-ink active:bg-surface',
        className,
      )}
      {...rest}
    >
      <span aria-hidden className="[&>svg]:size-[1.15rem]">
        {icon}
      </span>
    </button>
  );
}
