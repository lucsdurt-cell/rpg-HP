/**
 * Disciplina escolar (etapa 10, §129–§135). Pura e determinística.
 *
 * Uma infração só é DESCOBERTA por sorteio do motor que considera a gravidade, testemunhas e o
 * cuidado declarado (furtividade). Infrações não descobertas continuam só na memória do protagonista
 * — nada as revela depois automaticamente. Consequências são proporcionais e têm autoridade e
 * motivo; suspensão e expulsão nunca são automáticas (decisão da direção, contrato).
 */
import { SchoolRules } from '@/data/rules/schoolRules';
import { DETENTION_TASKS, RULE_BY_ID, type SchoolRule } from '@/data/school/regulations';
import { hashRoll } from '@/engine/history/core';
import type { InstitutionState } from './institution';
import type { HouseId } from './timetable';

export type Stealth = 'none' | 'careful' | 'very-careful';
const STEALTH_FACTOR: Record<Stealth, number> = { none: 0, careful: 0.5, 'very-careful': 1 };

export interface DetectionInput {
  seed: string;
  violationId: string;
  rule: SchoolRule;
  stealth: Stealth;
  /** Percepção/furtividade do protagonista (atributo efetivo de percepção, pontos). */
  perception: number;
  /** Fim de noite e madrugada: rondas; dia: professores e monitores por perto. */
  night: boolean;
  inst: InstitutionState;
}

export interface Detection {
  chance: number;
  discovered: boolean;
  witnesses: string[];
  evidence: number;
  by: { id: string; name: string } | null;
}

export function detect(i: DetectionInput): Detection {
  const D = SchoolRules.discipline;
  const sev = i.rule.severity;
  // Possíveis testemunhas: quem cuida do lugar (professor da área, diretores de casa nas rondas).
  const pool: Array<{ id: string; name: string }> = [];
  const head = Object.values(i.inst.heads).filter((h): h is { id: string; name: string } => !!h);
  if (i.rule.place === 'library') pool.push({ id: 'staff:librarian', name: 'Bibliotecária' });
  if (i.rule.place === 'classroom') pool.push(...Object.values(i.inst.teachers).slice(0, 4).map((t) => ({ id: t.id, name: t.name })));
  pool.push({ id: 'staff:caretaker', name: 'Zelador' }, ...head);
  const witnesses = pool.filter((p, k) => hashRoll(i.seed, 'witness', i.violationId, p.id, String(k)) < (i.night ? 0.12 : 0.2) * (1 - 0.6 * STEALTH_FACTOR[i.stealth])).slice(0, 3);
  const mitigation = D.stealthMitigation * STEALTH_FACTOR[i.stealth] * Math.min(1, 0.6 + i.perception / 40);
  const chance = Math.max(0.02, Math.min(0.95, (D.baseDetection[sev] ?? 0.3) * (1 - mitigation) + D.witnessBonus * witnesses.length));
  const roll = hashRoll(i.seed, 'detect', i.violationId);
  const discovered = roll < chance;
  const evidence = Math.round(Math.max(0, Math.min(100, (1 - STEALTH_FACTOR[i.stealth] * 0.7) * 60 + witnesses.length * 15 - roll * 20)));
  return { chance: Math.round(chance * 1000) / 1000, discovered, witnesses: witnesses.map((w) => w.id), evidence, by: discovered ? (witnesses[0] ?? pool[0] ?? null) : null };
}

export interface Consequence {
  points: number;
  detention: boolean;
  warning: boolean;
  letterHome: boolean;
  task: string;
  actions: string[];
}

/** Consequências proporcionais à gravidade (e à reincidência), nunca suspensão/expulsão. */
export function consequencesFor(ruleId: string, priorDiscovered: number, seed: string, violationId: string): Consequence {
  const D = SchoolRules.discipline;
  const rule = RULE_BY_ID.get(ruleId);
  const sev = rule?.severity ?? 1;
  const repeat = priorDiscovered >= 2 ? 1 : 0;
  const effSev = Math.min(5, sev + repeat);
  const points = D.pointsBySeverity[effSev] ?? 5;
  const detention = effSev >= D.detentionFrom;
  const letterHome = effSev >= D.letterFrom;
  const warning = effSev >= D.letterFrom;
  const task = DETENTION_TASKS[Math.floor(hashRoll(seed, 'task', violationId) * DETENTION_TASKS.length)] ?? DETENTION_TASKS[0]!;
  const actions = ['points', ...(detention ? ['detention'] : []), ...(warning ? ['warning'] : []), ...(letterHome ? ['letter-home'] : [])];
  return { points, detention, warning, letterHome, task, actions };
}

/** Situação disciplinar derivada das advertências (suspensão/expulsão nunca por aqui). */
export function standingFrom(warnings: number): 'good' | 'warned' | 'probation' {
  if (warnings >= SchoolRules.discipline.warningsForProbation) return 'probation';
  if (warnings > 0) return 'warned';
  return 'good';
}

export const houseOrNull = (h: string | null | undefined): HouseId | null => (h === 'gryffindor' || h === 'hufflepuff' || h === 'ravenclaw' || h === 'slytherin' ? h : null);
