/**
 * Simulador de progressão em longos períodos (§42–§43). Independente da interface e de
 * campanhas reais: recebe um personagem e devolve uma CÓPIA evoluída + amostras anuais.
 *
 * - individual: processa cada sessão, descanso e sono de cada dia (referência exata);
 * - agrupado: simula UMA semana representativa a partir do estado atual, mede o esforço
 *   equivalente por atributo (G(A₁) − G(A₀), curva com limite) e o aplica W vezes pela
 *   inversa exata da curva. W é adaptativo: cada bloco muda os atributos em no máximo
 *   `tolerance` (padrão 2%) e nunca atravessa mudança de fase (letivo/férias/vida adulta).
 *   Os retornos decrescentes e os limites são preservados exatamente; a aproximação está
 *   apenas em supor esforço semanal constante dentro do bloco (validada: < 1%).
 */
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { FIXED_SCALE } from '@/data/rules/mechanicsRules';
import type { ActivityProfile, DayTemplate, PhaseTemplate } from '@/data/rules/profiles';
import type { CharacterMechanics } from '@/services/validation/mechanicsSchemas';
import { attributeCeiling, type EngineCharacter } from './character';
import { consolidatedTotal } from './attributes';
import { consolidate } from './consolidation';
import { cumulativeEffort, cumulativeWithLimit, fromUnits, inverseCumulative, inverseWithLimit } from './curve';
import { KNOWLEDGE_CURVE } from './knowledge';
import { STRUCTURED_METHOD_EXAMPLE } from './methods';
import { advanceModifiers } from './modifiers';
import { applyTraining, passTime } from './training';
import { normalizeVitals, recover } from './vitals';

export interface SimulationSample {
  week: number;
  years: number;
  total: number;
  values: Record<string, number>;
}

export interface SimulationResult {
  character: EngineCharacter;
  samples: SimulationSample[];
  weeksSimulated: number;
  representativeWeeks: number;
  sessions: number;
  skippedSessions: number;
  skipReasons: Record<string, number>;
}

export interface SimulationOptions {
  years: number;
  mode: 'individual' | 'batched';
  /** Mudança relativa máxima por bloco agrupado. */
  tolerance?: number;
  /** Amostragem (semanas entre amostras; padrão 52). */
  sampleEvery?: number;
}

const WEEKS_PER_YEAR = 52;

function phaseAt(profile: ActivityProfile, week: number): { phase: PhaseTemplate; weeksLeft: number } {
  const year = Math.floor(week / WEEKS_PER_YEAR);
  let stage = profile.stages[0];
  for (const st of profile.stages) if (year >= st.fromYear) stage = st;
  if (!stage) throw new Error('Perfil sem ciclo');
  let w = week % WEEKS_PER_YEAR;
  const total = stage.phases.reduce((s, p) => s + p.weeks, 0);
  w %= total;
  for (const p of stage.phases) {
    if (w < p.weeks) return { phase: p, weeksLeft: p.weeks - w };
    w -= p.weeks;
  }
  const last = stage.phases[stage.phases.length - 1];
  if (!last) throw new Error('Fase vazia');
  return { phase: last, weeksLeft: 1 };
}

/** Prepara um personagem para simular: copia e garante o método estruturado disponível. */
export function prepareForSimulation(c: EngineCharacter): EngineCharacter {
  const hasMethod = c.mechanics.methods.some((m) => m.id === STRUCTURED_METHOD_EXAMPLE.id);
  return {
    ...c,
    mechanics: {
      ...c.mechanics,
      methods: hasMethod ? c.mechanics.methods : [...c.mechanics.methods, STRUCTURED_METHOD_EXAMPLE],
      // Simulações não acumulam eventos nem ids de operação (histórico enxuto).
      events: [],
      processedOperations: [],
    },
  };
}

interface DayStats {
  sessions: number;
  skipped: number;
  reasons: Record<string, number>;
}

export function simulateDay(c: EngineCharacter, d: DayTemplate, dayIndex: number, stats: DayStats): EngineCharacter {
  let ch = c;
  let used = 0;
  d.sessions.forEach((sess, i) => {
    stats.sessions += 1;
    const out = applyTraining(
      ch,
      {
        operationId: `sim:${dayIndex}:${i}`, activityId: sess.activityId, hours: sess.hours, intensity: sess.intensity, difficulty: 'adaptive',
        quality: sess.quality, guidance: sess.guidance, resources: sess.resources, environment: 'normal',
        methodId: sess.method ? STRUCTURED_METHOD_EXAMPLE.id : null, subject: sess.subject,
      },
      { worldDate: null },
    );
    if (out.ok) {
      ch = { ...ch, mechanics: out.mechanics };
      used += sess.hours;
    } else {
      stats.skipped += 1;
      stats.reasons[out.code] = (stats.reasons[out.code] ?? 0) + 1;
    }
  });
  const free = Math.max(0, 24 - d.sleepHours - used);
  let m: CharacterMechanics = ch.mechanics;
  if (free > 0) {
    m = recover({ traits: ch.traits, mechanics: m }, { hours: free, kind: 'rest', quality: 'adequate', environment: 'normal' }).mechanics;
    m = passTime({ traits: ch.traits, mechanics: m }, free).mechanics;
  }
  m = recover({ traits: ch.traits, mechanics: m }, { hours: d.sleepHours, kind: 'sleep', quality: d.sleepQuality, environment: 'normal' }).mechanics;
  m = consolidate({ traits: ch.traits, mechanics: m }, 'sleep', d.sleepQuality, d.sleepHours).mechanics;
  m = passTime({ traits: ch.traits, mechanics: m }, d.sleepHours).mechanics;
  m = normalizeVitals({ traits: ch.traits, mechanics: m });
  return { ...ch, mechanics: m };
}

function simulateWeek(c: EngineCharacter, phase: PhaseTemplate, week: number, stats: DayStats): EngineCharacter {
  let ch = c;
  phase.days.forEach((d, i) => {
    ch = simulateDay(ch, d, week * 7 + i, stats);
  });
  return ch;
}

/** Extrapola W semanas a partir de c0 usando a semana representativa c1 (curva exata). Usado também pelos avanços agrupados da etapa 4. */
export function extrapolate(c0: EngineCharacter, c1: EngineCharacter, weeks: number): EngineCharacter {
  const m0 = c0.mechanics;
  const m1 = c1.mechanics;
  const attributes = { ...m1.attributes };
  for (const a of ATTRIBUTE_IDS) {
    const limit = attributeCeiling(c0, a);
    const a0 = fromUnits(m0.attributes[a].units);
    const a1 = fromUnits(m1.attributes[a].units);
    if (a1 <= a0) continue;
    const e = cumulativeWithLimit(a1, limit) - cumulativeWithLimit(a0, limit);
    let end = inverseWithLimit(cumulativeWithLimit(a0, limit) + e * weeks, limit, undefined, a1);
    if (limit !== null) end = Math.min(end, limit);
    attributes[a] = { ...m1.attributes[a], units: Math.floor(end * FIXED_SCALE + 1e-6) };
  }
  const knowledge = m1.knowledge.map((r1) => {
    const r0 = m0.knowledge.find((r) => r.id === r1.id);
    const grow = (u0: number, u1: number) => {
      const p0 = u0 / FIXED_SCALE;
      const p1 = u1 / FIXED_SCALE;
      if (p1 <= p0) return u1;
      const e = cumulativeEffort(p1, KNOWLEDGE_CURVE) - cumulativeEffort(p0, KNOWLEDGE_CURVE);
      return Math.floor(inverseCumulative(cumulativeEffort(p0, KNOWLEDGE_CURVE) + e * weeks, KNOWLEDGE_CURVE, p1) * FIXED_SCALE);
    };
    return {
      ...r1,
      theoryUnits: grow(r0?.theoryUnits ?? 0, r1.theoryUnits),
      practiceUnits: grow(r0?.practiceUnits ?? 0, r1.practiceUnits),
      experienceHours: Math.round(((r0?.experienceHours ?? 0) + (r1.experienceHours - (r0?.experienceHours ?? 0)) * weeks) * 100) / 100,
    };
  });
  const experience = m1.experience.map((x1) => {
    const x0 = m0.experience.find((x) => x.id === x1.id);
    return { ...x1, pointsCenti: (x0?.pointsCenti ?? 0) + (x1.pointsCenti - (x0?.pointsCenti ?? 0)) * weeks };
  });
  const extraHours = (weeks - 1) * 7 * 24;
  const { modifiers } = advanceModifiers(m1.modifiers, extraHours);
  return { ...c1, mechanics: { ...m1, attributes, knowledge, experience, modifiers } };
}

const sample = (c: EngineCharacter, week: number): SimulationSample => ({
  week,
  years: week / WEEKS_PER_YEAR,
  total: consolidatedTotal(c),
  values: Object.fromEntries(ATTRIBUTE_IDS.map((a) => [a, Math.floor(fromUnits(c.mechanics.attributes[a].units))])),
});

export function simulateProfile(start: EngineCharacter, profile: ActivityProfile, opts: SimulationOptions): SimulationResult {
  const totalWeeks = Math.round(opts.years * WEEKS_PER_YEAR);
  const tolerance = opts.tolerance ?? 0.02;
  const sampleEvery = opts.sampleEvery ?? WEEKS_PER_YEAR;
  let c = prepareForSimulation(start);
  const samples: SimulationSample[] = [sample(c, 0)];
  const stats: DayStats = { sessions: 0, skipped: 0, reasons: {} };
  let week = 0;
  let representativeWeeks = 0;
  let nextSample = sampleEvery;
  while (week < totalWeeks) {
    const { phase, weeksLeft } = phaseAt(profile, week);
    const c1 = simulateWeek(c, phase, week, stats);
    representativeWeeks += 1;
    let span = 1;
    if (opts.mode === 'batched') {
      let rate = 0;
      for (const a of ATTRIBUTE_IDS) {
        const a0 = fromUnits(c.mechanics.attributes[a].units);
        const a1 = fromUnits(c1.mechanics.attributes[a].units);
        rate = Math.max(rate, (a1 - a0) / Math.max(1, a0));
      }
      const maxSpan = Math.min(weeksLeft, totalWeeks - week, nextSample - week);
      span = rate > 0 ? Math.max(1, Math.min(maxSpan, Math.floor(tolerance / rate))) : maxSpan;
    }
    c = span > 1 ? extrapolate(c, c1, span) : c1;
    week += span;
    while (week >= nextSample && nextSample <= totalWeeks) {
      samples.push(sample(c, nextSample));
      nextSample += sampleEvery;
    }
  }
  if (samples[samples.length - 1]?.week !== totalWeeks) samples.push(sample(c, totalWeeks));
  return { character: c, samples, weeksSimulated: totalWeeks, representativeWeeks, sessions: stats.sessions, skippedSessions: stats.skipped, skipReasons: stats.reasons };
}

/** Diferença relativa máxima entre dois resultados (por atributo e total). */
export function relativeDifference(a: SimulationResult, b: SimulationResult): number {
  const la = a.samples[a.samples.length - 1];
  const lb = b.samples[b.samples.length - 1];
  if (!la || !lb) return Infinity;
  let worst = Math.abs(la.total - lb.total) / Math.max(1, lb.total);
  for (const k of Object.keys(lb.values)) {
    const va = la.values[k] ?? 0;
    const vb = lb.values[k] ?? 0;
    if (vb >= 20) worst = Math.max(worst, Math.abs(va - vb) / vb);
  }
  return worst;
}

/** Três níveis de resolução para NPCs (§41): o motor é o mesmo; muda só o custo. */
export type ResolutionLevel = 'detailed' | 'intermediate' | 'aggregate';
export function progressCharacter(c: EngineCharacter, profile: ActivityProfile, years: number, level: ResolutionLevel): SimulationResult {
  if (level === 'detailed') return simulateProfile(c, profile, { years, mode: 'individual' });
  if (level === 'intermediate') return simulateProfile(c, profile, { years, mode: 'batched', tolerance: 0.02 });
  return simulateProfile(c, profile, { years, mode: 'batched', tolerance: 0.08 });
}
