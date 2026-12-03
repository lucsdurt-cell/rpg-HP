import { Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export function LoadingState({ label = 'Carregando…', className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn('flex items-center justify-center gap-3 py-10 text-ink-muted', className)}>
      <Loader2 aria-hidden className="size-5 ww-spin text-accent" />
      <span>{label}</span>
    </div>
  );
}
