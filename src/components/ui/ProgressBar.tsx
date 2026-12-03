import { cn } from '@/utils/cn';
import { percent } from '@/utils/format';

export type ProgressTone = 'accent' | 'health' | 'magic' | 'fatigue' | 'arcane';

const FILL: Record<ProgressTone, string> = {
  accent: 'bg-accent',
  health: 'bg-restore',
  magic: 'bg-mystic',
  fatigue: 'bg-danger',
  arcane: 'bg-arcane',
};

export interface ProgressBarProps {
  value: number;
  max: number;
  label: string;
  /** Texto do valor; sempre visível ou anunciado (nunca só cor). */
  valueText?: string;
  /** Texto anunciado por leitores de tela, se diferente do visível. */
  ariaValueText?: string;
  tone?: ProgressTone;
  showLabel?: boolean;
  /** Mantém o rótulo apenas para leitores de tela (o ícone identifica visualmente). */
  labelVisuallyHidden?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function ProgressBar({
  value,
  max,
  label,
  valueText,
  ariaValueText,
  tone = 'accent',
  showLabel = true,
  labelVisuallyHidden = false,
  size = 'sm',
  className,
}: ProgressBarProps) {
  const pct = percent(value, max);
  const text = valueText ?? `${Math.round(value)}/${max}`;
  return (
    <div className={cn('min-w-0', className)}>
      {showLabel && (
        <div className={cn('mb-1 flex items-baseline gap-2 text-xs', labelVisuallyHidden ? 'justify-end' : 'justify-between')}>
          <span className={labelVisuallyHidden ? 'ww-sr-only' : 'truncate text-ink-muted'}>{label}</span>
          <span className="font-medium tabular-nums text-ink">{text}</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        aria-valuetext={ariaValueText ?? text}
        className={cn(
          'w-full overflow-hidden rounded-full bg-bg/80 ring-1 ring-line',
          size === 'xs' ? 'h-1' : size === 'sm' ? 'h-1.5' : 'h-2.5',
        )}
      >
        <div className={cn('h-full rounded-full transition-[width] duration-500', FILL[tone])} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
