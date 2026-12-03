import { AlertTriangle, CircleDashed, CloudOff, Copy, FlaskConical, Loader2, Lock, Save, ShieldAlert, Wrench } from 'lucide-react';
import type { SaveIndicatorState } from '@/types/view';
import { cn } from '@/utils/cn';

/** Nunca comunica só por cor: ícone + texto (visível em telas largas, acessível sempre). */
const STATES: Record<SaveIndicatorState, { icon: typeof Save; label: string; short: string; cls: string; spin?: boolean }> = {
  demo: { icon: FlaskConical, label: 'Demonstração — nada é salvo', short: 'Não salvo', cls: 'text-arcane' },
  none: { icon: CloudOff, label: 'Sem campanha ativa', short: 'Sem campanha', cls: 'text-ink-muted' },
  unsaved: { icon: CircleDashed, label: 'Alterações não salvas', short: 'Não salvo', cls: 'text-accent' },
  saving: { icon: Loader2, label: 'Salvando…', short: 'Salvando…', cls: 'text-info', spin: true },
  saved: { icon: Save, label: 'Campanha salva', short: 'Salvo', cls: 'text-restore' },
  pending: { icon: CircleDashed, label: 'Gravação pendente', short: 'Pendente', cls: 'text-accent' },
  error: { icon: AlertTriangle, label: 'Falha ao salvar — o último estado salvo foi preservado', short: 'Erro ao salvar', cls: 'text-danger' },
  unavailable: { icon: CloudOff, label: 'Armazenamento local indisponível — nada pode ser salvo', short: 'Sem armazenamento', cls: 'text-warning' },
  conflict: { icon: Copy, label: 'Alterada em outra aba — recarregue (somente leitura)', short: 'Conflito', cls: 'text-warning' },
  readonly: { icon: Lock, label: 'Somente leitura (aberta em outra aba ou arquivada)', short: 'Somente leitura', cls: 'text-warning' },
  recovery: { icon: Wrench, label: 'Campanha em modo de recuperação', short: 'Recuperação', cls: 'text-danger' },
};

export function SaveIndicator({ state, className, message, showLabel = false }: { state: SaveIndicatorState; className?: string; message?: string | null; showLabel?: boolean }) {
  const s = STATES[state];
  const Icon = s.icon ?? ShieldAlert;
  const label = message ? `${s.label}. ${message}` : s.label;
  return (
    <span role="status" title={label} className={cn('inline-flex items-center gap-1.5 text-xs', s.cls, className)}>
      <Icon aria-hidden className={cn('size-4', s.spin && 'motion-safe:animate-spin')} />
      {showLabel ? (
        <span>{s.label}</span>
      ) : (
        <>
          <span className="hidden 2xl:inline">{s.short}</span>
          <span className="ww-sr-only 2xl:hidden">{label}</span>
        </>
      )}
    </span>
  );
}
