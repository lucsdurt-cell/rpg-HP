import { CheckCircle2, Info, Sparkles, TriangleAlert, X, OctagonAlert } from 'lucide-react';
import type { NotificationTone } from '@/types/domain';
import { cn } from '@/utils/cn';

const TONE = {
  info: { icon: Info, cls: 'border-info/60', iconCls: 'text-info', label: 'Informação' },
  success: { icon: CheckCircle2, cls: 'border-success/60', iconCls: 'text-success', label: 'Sucesso' },
  warning: { icon: TriangleAlert, cls: 'border-warning/60', iconCls: 'text-warning', label: 'Atenção' },
  danger: { icon: OctagonAlert, cls: 'border-danger/60', iconCls: 'text-danger', label: 'Perigo' },
  arcane: { icon: Sparkles, cls: 'border-arcane/60', iconCls: 'text-arcane', label: 'Aviso' },
} as const;

export interface NotificationProps {
  title: string;
  message?: string;
  tone?: NotificationTone;
  onDismiss?: () => void;
  className?: string;
}

/** Notificação com ícone + rótulo textual do tipo (não depende só da cor). */
export function Notification({ title, message, tone = 'info', onDismiss, className }: NotificationProps) {
  const t = TONE[tone];
  const Icon = t.icon;
  return (
    <div className={cn('ww-animate-in flex gap-3 rounded-ww border bg-surface-raised p-3 shadow-lg shadow-black/40', t.cls, className)}>
      <Icon aria-hidden className={cn('mt-0.5 size-4 shrink-0', t.iconCls)} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          <span className="ww-sr-only">{t.label}: </span>
          {title}
        </p>
        {message && <p className="mt-0.5 text-sm text-ink-muted">{message}</p>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dispensar notificação" className="self-start rounded p-0.5 text-ink-muted hover:text-ink">
          <X aria-hidden className="size-4" />
        </button>
      )}
    </div>
  );
}
