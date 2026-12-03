/**
 * Ciclo de vida das promessas (§60, §106). Uma promessa nunca "expira por idade": só um prazo
 * explícito vencido permite marcá-la como expirada, e cumpri-la exige evidência registrada (um
 * acontecimento/decisão confirmado) ou uma correção explícita com motivo.
 */
import type { MemoryEntryOf, PromiseState, RecordRef } from '@/services/validation/memorySchemas';

export type PromiseEntry = MemoryEntryOf<'promise'>;

export interface PromiseTransition {
  to: Exclude<PromiseState, 'active'>;
  at: number;
  note: string;
  evidence: RecordRef[];
  /** Correção validada (ex.: erro de registro) — exige motivo e fica rastreada. */
  correction: boolean;
}

export type TransitionCheck = { ok: true } | { ok: false; code: string; message: string };

export function checkPromiseTransition(p: PromiseEntry, tr: PromiseTransition): TransitionCheck {
  if (p.data.state !== 'active') return { ok: false, code: 'not-active', message: 'Somente promessas ativas mudam de estado.' };
  if (p.at !== null && tr.at < p.at) return { ok: false, code: 'before-promise', message: 'A resolução não pode ser anterior à promessa.' };
  if (tr.correction && tr.note.trim().length < 5) return { ok: false, code: 'correction-reason', message: 'Uma correção precisa de um motivo descrito.' };
  if (tr.to === 'fulfilled' && !tr.correction && tr.evidence.length === 0)
    return { ok: false, code: 'no-evidence', message: 'A promessa só pode ser marcada como cumprida com um acontecimento registrado que a cumpra (ou como correção com motivo).' };
  if (tr.to === 'expired') {
    if (p.data.deadline === null) return { ok: false, code: 'no-deadline', message: 'Sem prazo definido, a promessa não expira: o tempo passado não a apaga.' };
    if (tr.at < p.data.deadline) return { ok: false, code: 'not-due', message: 'O prazo da promessa ainda não venceu.' };
  }
  if ((tr.to === 'broken' || tr.to === 'impossible' || tr.to === 'cancelled') && tr.note.trim().length === 0)
    return { ok: false, code: 'no-note', message: 'Descreva o que aconteceu.' };
  return { ok: true };
}

export function applyPromiseTransition(p: PromiseEntry, tr: PromiseTransition, nowIso: string): PromiseEntry {
  return {
    ...p,
    updatedAt: nowIso,
    rev: p.rev + 1,
    data: { ...p.data, state: tr.to, resolution: { at: tr.at, note: tr.note, evidence: tr.evidence, correction: tr.correction } },
  };
}

export const PROMISE_STATE_LABEL: Record<PromiseState, string> = {
  active: 'Ativa',
  fulfilled: 'Cumprida',
  broken: 'Quebrada',
  cancelled: 'Cancelada por acordo',
  expired: 'Expirada',
  impossible: 'Impossibilitada',
};
