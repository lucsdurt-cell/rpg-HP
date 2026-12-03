/**
 * NarrativeArcManager (etapa 6, §16). Arcos são dinâmicos: começam, evoluem, pausam, são
 * abandonados, concluídos ou substituídos e podem coexistir. Nenhum é obrigatório e não há missão
 * principal. Títulos modestos, derivados da situação real (§14).
 */
import type { NarrativeArc, NarrativeState } from '@/services/validation/narrativeSchemas';
import type { NarrativeSubject } from './subject';

export type ArcState = NarrativeArc['state'];

/** Arco inicial a partir da situação real do protagonista (nunca uma profecia ou destino). */
export function initialArc(s: NarrativeSubject, id: string): NarrativeArc {
  const base = { id, state: 'active' as const, startedAt: s.now, endedAt: null, chapterIds: [], note: '' };
  if (s.scenarioId === 'receiving-letter' || s.scenarioId === 'home-before-magic')
    return { ...base, title: s.scenarioId === 'receiving-letter' ? 'A carta' : 'Antes da escola', kind: 'discovery' };
  if (s.school.kind === 'in-school') return { ...base, title: `${s.school.year}º ano escolar`, kind: 'school-year' };
  if (s.school.kind === 'pre-school') return { ...base, title: 'Antes da escola', kind: 'everyday' };
  if (s.scenarioId === 'starting-profession') return { ...base, title: 'Primeiro emprego', kind: 'career' };
  return { ...base, title: 'Vida cotidiana', kind: 'everyday' };
}

const TRANSITIONS: Record<ArcState, ArcState[]> = {
  active: ['paused', 'abandoned', 'done', 'replaced'],
  paused: ['active', 'abandoned', 'done', 'replaced'],
  abandoned: [],
  done: [],
  replaced: [],
};

export function canTransition(from: ArcState, to: ArcState): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Muda o estado de um arco; abandonado/concluído/substituído é definitivo. */
export function setArcState(state: NarrativeState, arcId: string, to: ArcState, at: number, note = ''): { ok: true; state: NarrativeState } | { ok: false; message: string } {
  const arc = state.arcs.find((a) => a.id === arcId);
  if (!arc) return { ok: false, message: 'Arco não encontrado.' };
  if (!canTransition(arc.state, to)) return { ok: false, message: `Um arco ${arc.state === 'abandoned' ? 'abandonado' : 'encerrado'} não volta sozinho.` };
  const ended = to === 'abandoned' || to === 'done' || to === 'replaced';
  return {
    ok: true,
    state: { ...state, arcs: state.arcs.map((a) => (a.id === arcId ? { ...a, state: to, endedAt: ended ? at : null, note: note.slice(0, 300) || a.note } : a)) },
  };
}

export function startArc(state: NarrativeState, arc: Omit<NarrativeArc, 'id' | 'chapterIds' | 'endedAt' | 'state'>): NarrativeState {
  const n = state.counters.arc + 1;
  const created: NarrativeArc = { ...arc, id: `arc-${n}`, state: 'active', endedAt: null, chapterIds: [] };
  return { ...state, counters: { ...state.counters, arc: n }, arcs: [...state.arcs, created].slice(-40) };
}

export const activeArc = (state: NarrativeState): NarrativeArc | null => state.arcs.find((a) => a.state === 'active') ?? null;
