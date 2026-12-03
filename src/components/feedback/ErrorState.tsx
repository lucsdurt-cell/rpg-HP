import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface ErrorStateProps {
  title?: string;
  message: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function ErrorState({ title = 'Algo deu errado', message, action, className }: ErrorStateProps) {
  return (
    <div role="alert" className={cn('flex flex-col items-center gap-3 rounded-ww border border-danger/50 bg-danger/10 px-6 py-8 text-center', className)}>
      <TriangleAlert aria-hidden className="size-7 text-danger" />
      <p className="font-display text-lg text-ink">{title}</p>
      <div className="max-w-md text-sm text-ink-muted">{message}</div>
      {action}
    </div>
  );
}
