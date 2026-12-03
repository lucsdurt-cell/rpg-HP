/**
 * Consultas leves sobre o estado temporal ATUAL (sem planejador nem motor de avanço), usadas
 * pela interface e pelo armazenamento sem carregar o motor completo no pacote inicial.
 */
import { findTimeActivity } from '@/data/time/activityCatalog';
import type { CharacterTimeProfile, PlannedSegment, TimeState } from '@/services/validation/timeSchemas';
import { dayIndexOf, formatMinute } from './calendar';

export const profileOf = (t: TimeState, characterId: string): CharacterTimeProfile => {
  const p = t.profiles.find((x) => x.characterId === characterId) ?? t.profiles[0];
  if (!p) throw new Error('Perfil temporal ausente');
  return p;
};

/** Segmento ocupando o personagem agora (pendente ou do plano do dia), se houver. */
export function runningSegment(t: TimeState): PlannedSegment | null {
  const now = t.clock.now;
  const executed = new Set(t.dayLog.executed);
  return (
    [
      ...t.pendingSegments,
      ...(t.dayPlan && t.dayPlan.day === dayIndexOf(now) ? t.dayPlan.segments.filter((s) => !executed.has(s.key)) : []),
    ].find((s) => s.sourceKind !== 'free' && !s.secondary && s.start < now && s.end > now) ?? null
  );
}

/** Texto da atividade que ocupa o personagem agora (null = livre para ações diretas). */
export function busyWith(sim: { time: TimeState }): string | null {
  const running = runningSegment(sim.time);
  if (!running) return null;
  return `${findTimeActivity(running.activityId)?.label ?? running.activityId} até ${formatMinute(running.end)}`;
}

/** Decisão obrigatória ainda aberta (bloqueia iniciar e continuar avanços). */
export const openRequiredDecision = (t: TimeState) => t.decisions.find((d) => d.status === 'open' && d.required) ?? null;

/**
 * Por que o avanço interrompido não pode continuar AGORA (null = pode). Regra única usada pelo
 * motor (`continueAdvance`) e pela interface. Decisões pendentes são verificadas no estado atual
 * (resolvida a decisão, o avanço pode continuar); `interruption.canContinue` só é falso quando a
 * própria natureza da interrupção impede continuar (erro de processamento).
 */
export function continueBlockReason(t: TimeState): string | null {
  const op = t.advance;
  if (!op || op.status !== 'interrupted') return 'Nenhum avanço interrompido.';
  if (op.interruption && !op.interruption.canContinue) return 'Este avanço não pode continuar; inicie um novo.';
  const dec = openRequiredDecision(t);
  if (dec) return `Resolva a decisão pendente: ${dec.prompt}`;
  if (t.clock.now >= op.target) return 'O avanço já chegou ao destino.';
  return null;
}
