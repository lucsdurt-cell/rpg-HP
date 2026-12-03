import type { ReactNode } from 'react';
import { FastForward, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { AdvancePreview } from '@/engine/time/presentation/advanceView';

export interface AdvancePreviewCardProps {
  preview: AdvancePreview | null;
  onAdvance: () => void;
  busy: boolean;
  /** Motivo pelo qual nenhum avanço pode começar agora (avanço em curso, decisão pendente…). */
  blockedReason: string | null;
}

const Term = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-ink-muted">{label}</dt>
    <dd className="text-ink">{children}</dd>
  </div>
);

/**
 * Prévia calculada pelo motor, antes de qualquer passagem de tempo (§53): destino, PLANEJAMENTO
 * conhecido, ESTIMATIVA de horas e o aviso de que o resultado confirmado só existe no relatório.
 */
export function AdvancePreviewCard({ preview, onAdvance, busy, blockedReason }: AdvancePreviewCardProps) {
  const blocked = blockedReason ?? (preview?.ok ? preview.blocked : null);
  return (
    <section aria-label="Prévia do avanço" className="rounded-ww border border-line bg-surface p-4">
      <h3 className="font-display text-lg text-heading">Prévia</h3>
      {!preview && <p className="mt-2 text-sm text-ink-muted">Escolha um destino para ver quando o avanço termina.</p>}
      {preview && !preview.ok && (
        <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-danger">
          <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
          {preview.message}
        </p>
      )}
      {preview?.ok && (
        <>
          <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-muted">Destino</dt>
              <dd className="text-ink">{preview.targetLabel}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-muted">{preview.upperBound ? 'No máximo até' : 'Termina em'}</dt>
              <dd className="font-medium text-ink">{preview.atLabel}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-muted">Duração</dt>
              <dd className="text-ink">
                {preview.duration}
                {preview.days > 0 && <span className="text-ink-muted"> ({preview.days.toLocaleString('pt-BR')} {preview.days === 1 ? 'dia' : 'dias'} no calendário)</span>}
              </dd>
            </div>
            {preview.upperBound && (
              <div className="sm:col-span-2">
                <dd className="text-xs text-ink-muted">É um limite: o avanço termina assim que o objetivo ou o acontecimento ocorrer.</dd>
              </div>
            )}
            {preview.needsConfirm && (
              <div className="sm:col-span-2">
                <dd className="text-xs text-warning">Avanço longo (mais de 30 dias): será pedida uma confirmação.</dd>
              </div>
            )}
          </dl>

          <section aria-label="Planejamento conhecido" className="mt-4 border-t border-line pt-3 text-sm">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">Planejamento · o que já está marcado</h4>
            <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2">
              <Term label="Rotinas ativas">
                {preview.plan.routines.toLocaleString('pt-BR')}
                {!preview.plan.routinesRun && preview.plan.routines > 0 && <span className="text-warning"> (não rodam neste avanço)</span>}
              </Term>
              <Term label="Compromissos no período">{preview.plan.appointments.toLocaleString('pt-BR')}</Term>
              <Term label="Projetos ativos">{preview.plan.projects.toLocaleString('pt-BR')}</Term>
              <Term label="Possíveis interrupções conhecidas">{preview.plan.interruptions.toLocaleString('pt-BR')}</Term>
            </dl>
            {preview.plan.interruptionSamples.length > 0 && (
              <ul aria-label="Primeiras interrupções conhecidas" className="mt-2 flex flex-col gap-0.5 text-xs text-ink-secondary">
                {preview.plan.interruptionSamples.map((s) => <li key={s}>{s}</li>)}
              </ul>
            )}
          </section>

          <section aria-label="Estimativa de tempo" className="mt-3 border-t border-line pt-3 text-sm">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">Estimativa · horas com o estado atual</h4>
            {preview.estimate.rows.length === 0 ? (
              <p className="mt-2 text-ink-muted">Nenhuma atividade planejada no período.</p>
            ) : (
              <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
                {preview.estimate.rows.map((r) => (
                  <Term key={r.bucket} label={r.label}>≈ {r.hours}</Term>
                ))}
              </dl>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              {preview.estimate.basis} Fadiga, ferimentos, acontecimentos e mudanças de rotina alteram o resultado; ganhos de atributos não são estimados.
            </p>
          </section>
          <p className="mt-3 text-xs text-ink-muted">
            <span className="font-semibold text-ink-secondary">Resultado confirmado:</span> só no relatório, depois do avanço.
          </p>
        </>
      )}
      {blocked && <p className="mt-3 text-sm text-warning">{blocked}</p>}
      <Button className="mt-4" variant="primary" leftIcon={<FastForward aria-hidden className="size-4" />} onClick={onAdvance} disabled={!preview?.ok || !!blocked} loading={busy} loadingLabel="Iniciando avanço…">
        Avançar o tempo
      </Button>
    </section>
  );
}
