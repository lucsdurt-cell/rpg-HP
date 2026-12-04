/**
 * Conhecimento acadêmico por unidade do currículo (etapa 10, §45–§54). Puro.
 *
 * NADA aqui cria conhecimento: o ganho real vem do motor da etapa 3 (aulas, estudo e prática
 * executados pelo tempo) no registro `kn:<área>:hogwarts-<disciplina>`. Este módulo só DISTRIBUI o
 * que foi aprendido pelas unidades que o protagonista de fato tocou (aulas assistidas no ritmo do
 * professor, estudos dirigidos) e mede o estado de cada unidade contra a exigência dela.
 *
 * Exigência da unidade = ganho esperado de quem assiste a todas as aulas do ano (calculado pela
 * MESMA curva de rendimentos decrescentes da etapa 3, com o esforço de referência medido) dividido
 * pelas unidades do ano × `requirementFactor`. Teoria e prática são medidas separadamente.
 */
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import { SchoolRules } from '@/data/rules/schoolRules';
import { CURRICULUM, UNIT_BY_ID, unitsOf, type CurriculumUnit } from '@/data/school/curriculum';
import { subjectDef, type SubjectId } from '@/data/school/subjects';
import { KNOWLEDGE_CURVE } from '@/engine/mechanics/knowledge';
import { inverseCumulative } from '@/engine/mechanics/curve';
import type { SchoolState, UnitLearning } from '@/services/validation/schoolSchemas';

export const LEARNING_STATE_IDS = ['unknown', 'introduced', 'understood', 'practiced', 'proficient', 'advanced'] as const;
export type LearningStateId = (typeof LEARNING_STATE_IDS)[number];
export const LEARNING_STATE_LABEL: Record<LearningStateId, string> = {
  unknown: 'Não estudado', introduced: 'Introduzido', understood: 'Compreendido', practiced: 'Praticado', proficient: 'Proficiente', advanced: 'Avançado',
};

/** Exigência (unidades do motor ×10 000) de teoria e prática de cada unidade. */
const REQ = new Map<string, { t: number; p: number }>();

function computeSubject(subjectId: SubjectId): void {
  const def = subjectDef(subjectId);
  const th = def.classTheory;
  const sessions = subjectId === 'astronomy' ? SchoolRules.pace.expectedAstronomyPerYear : SchoolRules.pace.expectedSessionsPerYear;
  const hours = subjectId === 'astronomy' ? SchoolRules.timetable.astronomyMinutes / 60 : SchoolRules.timetable.periodMinutes / 60;
  const yearly = SchoolRules.pace.referenceEffortPerHour * sessions * hours;
  let et = 0;
  let ep = 0;
  let prevT = 0;
  let prevP = 0;
  for (const year of def.years) {
    et += yearly * th;
    ep += yearly * (1 - th);
    const pt = inverseCumulative(et, KNOWLEDGE_CURVE);
    const pp = inverseCumulative(ep, KNOWLEDGE_CURVE);
    const units = unitsOf(subjectId, year);
    for (const u of units) {
      REQ.set(u.id, {
        t: Math.max(1, Math.round(((pt - prevT) / units.length) * SchoolRules.pace.requirementFactor * FIXED_SCALE)),
        p: Math.max(1, Math.round(((pp - prevP) / units.length) * SchoolRules.pace.requirementFactor * FIXED_SCALE)),
      });
    }
    prevT = pt;
    prevP = pp;
  }
}

export function unitRequirement(unitId: string): { t: number; p: number } {
  let r = REQ.get(unitId);
  if (!r) {
    const u = UNIT_BY_ID.get(unitId);
    if (!u) return { t: 1, p: 1 };
    computeSubject(u.subjectId);
    r = REQ.get(unitId) ?? { t: 1, p: 1 };
  }
  return r;
}

export const emptyLearning = (at: number): UnitLearning => ({ t: 0, p: 0, h: 0, sessions: 0, missed: 0, studied: 0, first: at, last: at });

/** Frações de teoria e prática da unidade (0 = nada; 1 = exigência cumprida). */
export function unitRatios(l: UnitLearning | undefined, unitId: string): { t: number; p: number } {
  if (!l) return { t: 0, p: 0 };
  const r = unitRequirement(unitId);
  return { t: l.t / r.t, p: l.p / r.p };
}

/** Estado de aprendizado (teoria e prática separadas: compreender ≠ praticar). */
export function unitState(l: UnitLearning | undefined, unitId: string): LearningStateId {
  const { t, p } = unitRatios(l, unitId);
  const L = SchoolRules.learning;
  if (t >= L.advanced && p >= L.advanced) return 'advanced';
  if (t >= L.proficient && p >= L.proficient) return 'proficient';
  if (t >= L.understood && p >= L.practiced) return 'practiced';
  if (t >= L.understood) return 'understood';
  if (t >= L.introduced || p >= L.introduced) return 'introduced';
  return 'unknown';
}

/** Unidades da disciplina que o professor já deveria ter dado após `held` aulas no ano. */
export function unitsCoveredBy(subjectId: SubjectId, year: number, held: number, planned: number): CurriculumUnit[] {
  const units = unitsOf(subjectId, year);
  if (!units.length || held <= 0) return [];
  const n = Math.min(units.length, Math.floor((held * units.length) / Math.max(1, planned)) + 1);
  return units.slice(0, n);
}

/** Pré-requisitos da unidade ainda não compreendidos. */
export function missingPrerequisites(learning: SchoolState['learning'], unitId: string): string[] {
  const u = UNIT_BY_ID.get(unitId);
  if (!u) return [];
  return u.requires.filter((r) => unitRatios(learning[r], r).t < SchoolRules.advancedStudy.prerequisiteTheory);
}

/**
 * Estudo antecipado (§52): permitido só com os pré-requisitos ao menos compreendidos. Nunca concede
 * domínio: o que valer é o que o motor registrar depois, com a curva de rendimentos decrescentes.
 */
export function canStudyUnit(learning: SchoolState['learning'], unitId: string, allowed: boolean): { ok: true } | { ok: false; reason: string } {
  if (!UNIT_BY_ID.has(unitId)) return { ok: false, reason: 'Unidade inexistente no currículo.' };
  if (!allowed) return { ok: false, reason: 'O estudo antecipado está desligado na configuração da escola.' };
  const miss = missingPrerequisites(learning, unitId);
  if (miss.length) return { ok: false, reason: `Faltam pré-requisitos: ${miss.map((m) => UNIT_BY_ID.get(m)?.name ?? m).join('; ')}.` };
  return { ok: true };
}

export interface Touch {
  unitId: string;
  /** Peso relativo (horas efetivas na unidade). */
  weight: number;
  kind: 'class' | 'study';
}

/**
 * Distribui um ganho REAL (unidades do motor) pelas unidades tocadas, proporcionalmente às horas.
 * A soma distribuída é exatamente o ganho (o resto do arredondamento vai para a maior parcela).
 */
export function distribute(learning: SchoolState['learning'], gain: { t: number; p: number; h: number }, touches: readonly Touch[], at: number): SchoolState['learning'] {
  const list = touches.filter((x) => x.weight > 0 && UNIT_BY_ID.has(x.unitId));
  if (!list.length || (gain.t <= 0 && gain.p <= 0 && gain.h <= 0)) return learning;
  const total = list.reduce((s, x) => s + x.weight, 0);
  const out = { ...learning };
  let restT = Math.max(0, gain.t);
  let restP = Math.max(0, gain.p);
  list.forEach((x, i) => {
    const share = x.weight / total;
    const last = i === list.length - 1;
    const dt = last ? restT : Math.floor(Math.max(0, gain.t) * share);
    const dp = last ? restP : Math.floor(Math.max(0, gain.p) * share);
    restT -= dt;
    restP -= dp;
    const cur = out[x.unitId] ?? emptyLearning(at);
    out[x.unitId] = {
      ...cur,
      t: cur.t + dt,
      p: cur.p + dp,
      h: Math.round((cur.h + gain.h * share) * 100) / 100,
      studied: x.kind === 'study' ? Math.round((cur.studied + x.weight) * 100) / 100 : cur.studied,
      last: at,
    };
  });
  return out;
}

/** Domínio médio (0–1,5) das unidades de uma disciplina até um ano, por componente. */
export function subjectMastery(learning: SchoolState['learning'], subjectId: SubjectId, fromYear: number, toYear: number): { t: number; p: number; units: number } {
  const units = CURRICULUM.filter((u) => u.subjectId === subjectId && u.year >= fromYear && u.year <= toYear);
  if (!units.length) return { t: 0, p: 0, units: 0 };
  let t = 0;
  let p = 0;
  for (const u of units) {
    const r = unitRatios(learning[u.id], u.id);
    t += Math.min(1.5, r.t);
    p += Math.min(1.5, r.p);
  }
  return { t: t / units.length, p: p / units.length, units: units.length };
}

/** Grafo de pré-requisitos (para a interface): arestas pré-requisito → unidade. */
export function prerequisiteEdges(subjectId: SubjectId): Array<[string, string]> {
  return CURRICULUM.filter((u) => u.subjectId === subjectId).flatMap((u) => u.requires.map((r): [string, string] => [r, u.id]));
}
