/**
 * Laboratório de balanceamento (§54–55): funções puras que operam SOMENTE sobre personagens
 * fictícios de teste em memória. Nada aqui lê ou grava campanhas.
 */
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { findProfile } from '@/data/rules/profiles';
import { findFixture } from '@/data/rules/testFixtures';
import { buildTestCharacter } from './factory';
import type { EngineCharacter } from './character';
import { numericTier } from './ranks';
import { simulateProfile, type SimulationResult } from './simulation';
import type { TrainingBreakdown } from './training';
import { fmt } from './presentation';

export interface LabSimulationRequest {
  fixtureId: string;
  profileId: string;
  years: number;
  mode: 'individual' | 'batched';
}

export interface LabSimulationSummary {
  request: LabSimulationRequest;
  points: Array<{ x: number; y: number; label: string }>;
  yearly: Array<{ year: number; total: number; rank: string }>;
  finalAttributes: Array<{ id: string; label: string; value: number }>;
  finalTotal: number;
  finalRank: string;
  weeksSimulated: number;
  representativeWeeks: number;
  sessions: number;
  skippedSessions: number;
  skipReasons: Array<{ reason: string; count: number }>;
}

export const LAB_MAX_YEARS = 100;

export function labCharacter(fixtureId: string): EngineCharacter {
  const spec = findFixture(fixtureId);
  if (!spec) throw new Error(`Personagem de teste inexistente: ${fixtureId}`);
  return buildTestCharacter(spec);
}

export function validateLabRequest(r: LabSimulationRequest): string | null {
  if (!findFixture(r.fixtureId)) return 'Personagem de teste inexistente.';
  if (!findProfile(r.profileId)) return 'Perfil de atividade inexistente.';
  if (!Number.isFinite(r.years) || r.years < 1 || r.years > LAB_MAX_YEARS) return `Duração entre 1 e ${LAB_MAX_YEARS} anos.`;
  return null;
}

export function summarize(request: LabSimulationRequest, res: SimulationResult): LabSimulationSummary {
  const yearly = res.samples.map((s) => ({ year: Math.round(s.years * 10) / 10, total: s.total, rank: numericTier(s.total) }));
  const last = res.samples[res.samples.length - 1];
  const finalTotal = last?.total ?? 0;
  return {
    request,
    points: res.samples.map((s, i) => ({ x: i, y: s.total, label: `Ano ${fmt(s.years, s.years % 1 ? 1 : 0)}` })),
    yearly,
    finalAttributes: ATTRIBUTE_IDS.map((a) => ({ id: a, label: ATTRIBUTE_INFO[a].label, value: last?.values[a] ?? 0 })),
    finalTotal,
    finalRank: numericTier(finalTotal),
    weeksSimulated: res.weeksSimulated,
    representativeWeeks: res.representativeWeeks,
    sessions: res.sessions,
    skippedSessions: res.skippedSessions,
    skipReasons: Object.entries(res.skipReasons).map(([reason, count]) => ({ reason, count })),
  };
}

/** Executa a simulação longa (usada pelo Worker e pelo modo de contingência). */
export function runLabSimulation(r: LabSimulationRequest): LabSimulationSummary {
  const err = validateLabRequest(r);
  if (err) throw new Error(err);
  const profile = findProfile(r.profileId);
  if (!profile) throw new Error('Perfil inexistente.');
  return summarize(r, simulateProfile(labCharacter(r.fixtureId), profile, { years: r.years, mode: r.mode }));
}

/** Detalhamento legível de uma prévia de treino: fatores, ganhos e custos. */
export function breakdownView(b: TrainingBreakdown) {
  return {
    activity: b.activity.name,
    challenge: fmt(b.challenge),
    productiveHours: fmt(b.productiveHours, 2),
    factors: b.factors.map((f) => ({ id: f.id, label: f.label, value: `× ${fmt(f.value, 3)}`, note: f.note ?? '' })),
    totalMultiplier: fmt(b.totalMultiplier, 3),
    failureChance: `${fmt(b.failureChance * 100, 1)}%`,
    lines: b.lines.map((l) => ({
      id: l.attribute,
      label: ATTRIBUTE_INFO[l.attribute].label,
      weight: `${fmt(l.weight * 100, 0)}%`,
      adequacy: fmt(l.adequacy, 3),
      effort: fmt(l.effort, 3),
      immediate: fmt(l.immediateEffort, 3),
      pending: fmt(l.pendingEffort, 3),
      gain: fmt(l.gain, 4),
      before: fmt(l.before, 3),
      after: fmt(l.after, 3),
      limited: l.limited,
    })),
    energyCost: fmt(b.energyCost, 2),
    fatigue: Object.entries(b.fatigue).map(([k, v]) => ({ id: k, value: fmt(v, 1) })),
    experience: fmt(b.experiencePoints, 2),
    knowledge: b.knowledge ? `${b.knowledge.area} / ${b.knowledge.subject}: teoria ${fmt(b.knowledge.theoryEffort, 2)}, prática ${fmt(b.knowledge.practiceEffort, 2)}` : 'Nenhum',
    notes: b.notes,
  };
}
