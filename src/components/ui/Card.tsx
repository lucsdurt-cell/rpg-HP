import type { ComponentProps } from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends ComponentProps<'div'> {
  framed?: boolean;
  interactive?: boolean;
}

export function Card({ framed = false, interactive = false, className, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-ww p-[var(--ww-density-pad)]',
        framed ? 'ww-frame' : 'border border-line bg-surface',
        interactive && 'transition-colors hover:border-accent/60',
        className,
      )}
      {...rest}
    />
  );
}
