import { useMemo, useState } from 'react';
import { AdvanceOptionsForm, type AdvanceOptionsValue } from '@/components/time/AdvanceOptionsForm';
import { AdvancePreviewCard } from '@/components/time/AdvancePreviewCard';
import { AdvanceProgress } from '@/components/time/AdvanceProgress';
import { AdvanceStatusCard } from '@/components/time/AdvanceStatusCard';
import { AdvanceTargetPicker, type DurationUnit } from '@/components/time/AdvanceTargetPicker';
import { ClockSummary } from '@/components/time/ClockSummary';
import { DecisionPanel } from '@/components/time/DecisionPanel';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { TimeSim } from '@/engine/time/advance';
import { dateOf, minuteOfDate, type WorldDate } from '@/engine/time/calendar';
import { advanceOptionsSummary, advanceProgressView, advanceStatusView, CUSTOM_UNITS, openDecisions, previewAdvance, QUICK_ADVANCES, SMART_ADVANCES, type DecisionView } from '@/engine/time/presentation/advanceView';
import { clockView, type TimeViewSource } from '@/engine/time/presentation/clockView';
import { useTimeActions } from '@/hooks/useTimeActions';
import type { AdvanceTarget } from '@/services/validation/timeSchemas';
import { useCampaignStore, type AdvanceOutcome } from '@/stores/campaignStore';

export interface AdvanceSectionProps {
  sim: TimeSim;
  live: TimeViewSource;
  running: boolean;
  onOpenReport: (reportId: string) => void;
}

/** Aba "Avançar": relógio, decisões pendentes, último avanço, escolha do destino, prévia e execução. */
export function AdvanceSection({ sim, live, running, onOpenReport }: AdvanceSectionProps) {
  const advanceUi = useCampaignStore((s) => s.advanceUi);
  const advanceTime = useCampaignStore((s) => s.advanceTime);
  const continueAdvance = useCampaignStore((s) => s.continueAdvance);
  const cancelAdvance = useCampaignStore((s) => s.cancelAdvance);
  const { run, pending, notify } = useTimeActions();

  const clock = useMemo(() => clockView(live), [live]);
  const cancelRequested = advanceUi?.cancelRequested ?? false;
  const progressView = useMemo(() => (running ? advanceProgressView(live.time, cancelRequested) : null), [running, live, cancelRequested]);
  const status = useMemo(() => advanceStatusView(sim), [sim]);
  const decisions = useMemo(() => openDecisions(sim), [sim]);

  const [selected, setSelected] = useState<string | null>(null);
  const [custom, setCustom] = useState<{ amount: number; unit: DurationUnit }>({ amount: 2, unit: 'day' });
  const [until, setUntil] = useState<{ date: WorldDate; minute: number }>(() => ({ date: dateOf(sim.time.clock.now + 1440), minute: 8 * 60 }));
  const [goalYears, setGoalYears] = useState(5);
  const [options, setOptions] = useState<AdvanceOptionsValue>(() => ({
    policy: sim.time.automation.defaultPolicy, stopOn: [...sim.time.automation.stopOn], keepRoutines: true, report: 'summary',
  }));
  const [confirmLong, setConfirmLong] = useState(false);
  const [starting, setStarting] = useState(false);
  const [irreversible, setIrreversible] = useState<{ decision: DecisionView; option: DecisionView['options'][number] } | null>(null);

  const target = useMemo<AdvanceTarget | null>(() => {
    if (!selected) return null;
    if (selected === 'custom') return { kind: 'duration', amount: custom.amount, unit: custom.unit };
    if (selected === 'until') {
      try {
        return { kind: 'until', at: minuteOfDate(until.date) + until.minute };
      } catch {
        return null;
      }
    }
    if (selected === 'next-goal') return { kind: 'next-goal', maxYears: goalYears };
    return [...QUICK_ADVANCES, ...SMART_ADVANCES].find((o) => o.id === selected)?.target ?? null;
  }, [selected, custom, until, goalYears]);

  const { keepRoutines, policy, stopOn } = options;
  const preview = useMemo(
    () => (target && !running ? previewAdvance(sim, target, { keepRoutines, policy, stopOn }) : null),
    [sim, target, running, keepRoutines, policy, stopOn],
  );

  /** Mensagem final do avanço conforme o estado gravado (concluído, interrompido ou cancelado). */
  const report = (res: AdvanceOutcome) => {
    const op = useCampaignStore.getState().campaign?.state.time.advance;
    if (!res.ok) notify({ title: 'Avanço não realizado', message: res.message, tone: 'danger', autoDismissMs: 10_000 });
    else if (op?.status === 'interrupted') notify({ title: 'Avanço interrompido', message: op.interruption?.reason, tone: 'warning', autoDismissMs: 10_000 });
    else if (op?.status === 'cancelled') notify({ title: 'Avanço cancelado', message: 'Todo o tempo processado foi preservado.', tone: 'info' });
    else notify({ title: 'Avanço concluído', message: 'Veja o relatório para os detalhes do período.', tone: 'success' });
  };

  const start = async () => {
    if (!target) return;
    setConfirmLong(false);
    setStarting(true);
    try {
      const res = await advanceTime({ target, policy: options.policy, stopOn: options.stopOn, keepRoutines: options.keepRoutines, report: options.report });
      report(res);
      if (res.ok) setSelected(null);
    } finally {
      setStarting(false);
    }
  };

  const resume = async () => {
    setStarting(true);
    try {
      report(await continueAdvance());
    } finally {
      setStarting(false);
    }
  };

  const choose = (decision: DecisionView, option: DecisionView['options'][number]) => {
    setIrreversible(null);
    void run(`decision-${decision.id}`, (operationId) => ({ type: 'resolve-decision', operationId, decisionId: decision.id, choiceId: option.id }), `Decisão registrada: ${option.label}`);
  };

  const blockedReason = running ? 'Já existe um avanço em andamento.' : null;

  return (
    <div className="flex flex-col gap-5">
      <ClockSummary clock={clock} />
      {running && advanceUi && (
        <AdvanceProgress
          progress={advanceUi.progress}
          view={progressView}
          via={advanceUi.via}
          cancelRequested={advanceUi.cancelRequested}
          current={`${clock.dateLabel}, ${clock.timeLabel}`}
          onCancel={() => void cancelAdvance()}
        />
      )}
      <DecisionPanel decisions={decisions} busyKey={pending} onChoose={(d, o) => (o.irreversible ? setIrreversible({ decision: d, option: o }) : choose(d, o))} />
      {status && !running && (
        <AdvanceStatusCard status={status} busy={starting} onContinue={() => void resume()} onCancel={() => void cancelAdvance()} onOpenReport={() => onOpenReport(status.reportId)} />
      )}
      {!running && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-5">
            <AdvanceTargetPicker
              quick={QUICK_ADVANCES}
              smart={SMART_ADVANCES}
              units={CUSTOM_UNITS}
              selected={selected}
              onPick={setSelected}
              custom={custom}
              onCustomChange={setCustom}
              until={until}
              onUntilChange={setUntil}
              goalYears={goalYears}
              onGoalYearsChange={setGoalYears}
            />
            <AdvanceOptionsForm value={options} onChange={setOptions} routinesAutomationOff={!sim.time.automation.runRoutines} />
          </div>
          <div className="min-w-0 xl:sticky xl:top-4 xl:self-start">
            <AdvancePreviewCard preview={preview} busy={starting} blockedReason={blockedReason} onAdvance={() => (preview?.ok && preview.needsConfirm ? setConfirmLong(true) : void start())} />
            {status?.status === 'interrupted' && (
              <p className="mt-2 text-xs text-ink-muted">Um novo avanço substitui o interrompido (o relatório parcial é preservado).</p>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLong}
        title="Confirmar avanço longo?"
        description={
          preview?.ok
            ? `O tempo vai avançar ${preview.duration}, ${preview.upperBound ? 'no máximo ' : ''}até ${preview.atLabel}. ${advanceOptionsSummary(options, !sim.time.automation.runRoutines)} O tempo vivido não pode ser desfeito; o progresso é salvo em pontos de controle e pode ser cancelado no caminho.`
            : ''
        }
        confirmLabel="Avançar"
        onConfirm={() => void start()}
        onCancel={() => setConfirmLong(false)}
      />
      <ConfirmDialog
        open={!!irreversible}
        tone="danger"
        title="Decisão irreversível"
        description={irreversible ? `“${irreversible.option.label}” não poderá ser desfeita. ${irreversible.option.note}`.trim() : ''}
        confirmLabel="Decidir"
        onConfirm={() => irreversible && choose(irreversible.decision, irreversible.option)}
        onCancel={() => setIrreversible(null)}
      />
    </div>
  );
}
