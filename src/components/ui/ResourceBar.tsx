import { Droplet, Heart, Sparkles } from 'lucide-react';
import type { ResourceView } from '@/types/view';
import { cn } from '@/utils/cn';
import { EMPTY_VALUE } from '@/utils/format';
import { resourceStateLabel } from '@/utils/resources';
import { ProgressBar, type ProgressTone } from './ProgressBar';

const ICON = { health: Heart, magic: Sparkles, fatigue: Droplet } as const;
const TONE: Record<ResourceView['id'], ProgressTone> = { health: 'health', magic: 'magic', fatigue: 'fatigue' };

export interface ResourceBarProps {
  /** null = sem campanha: exibe traço, nunca um valor inventado. */
  resource: ResourceView | null;
  id: ResourceView['id'];
  label: string;
  compact?: boolean;
  className?: string;
}

export function ResourceBar({ resource, id, label, compact = false, className }: ResourceBarProps) {
  const Icon = ICON[id];
  if (!resource) {
    return (
      <div className={cn('flex min-w-0 items-center gap-2 text-xs text-ink-muted', className)}>
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className={cn(compact && 'ww-sr-only')}>{label}:</span>
        <span aria-label={`${label}: sem dados`}>{EMPTY_VALUE}</span>
      </div>
    );
  }
  const state = resourceStateLabel(resource);
  const text = `${resource.current}/${resource.max}`;
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)} title={`${label}: ${text} (${state})`}>
      <Icon aria-hidden className={cn('size-3.5 shrink-0', id === 'health' ? 'text-restore' : id === 'magic' ? 'text-mystic' : 'text-danger')} />
      <ProgressBar
        className="flex-1"
        value={resource.current}
        max={resource.max}
        label={label}
        valueText={text}
        ariaValueText={`${text} — ${state}`}
        tone={TONE[id]}
        showLabel={!compact}
        labelVisuallyHidden
        size="sm"
      />
      {compact && <span className="text-xs tabular-nums text-ink">{resource.current}</span>}
    </div>
  );
}
