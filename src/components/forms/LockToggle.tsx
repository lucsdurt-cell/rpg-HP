import { Lock, LockOpen } from 'lucide-react';
import { cn } from '@/utils/cn';

/** Bloqueia uma seção contra a geração aleatória. */
export function LockToggle({ label, locked, onChange }: { label: string; locked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      aria-pressed={locked}
      onClick={() => onChange(!locked)}
      className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs', locked ? 'border-accent text-accent-strong' : 'border-line text-ink-muted hover:border-ink-muted')}
    >
      {locked ? <Lock aria-hidden className="size-3.5" /> : <LockOpen aria-hidden className="size-3.5" />}
      {locked ? `${label}: bloqueado` : `${label}: livre`}
      <span className="ww-sr-only"> na geração aleatória</span>
    </button>
  );
}
