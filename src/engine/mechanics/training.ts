/**
 * Motor de treinamento (etapa 3). Função pura e transacional: recebe personagem, solicitação
 * e contexto; devolve o NOVO estado + explicação dos cálculos, ou um erro sem alteração parcial.
 *
 * Esforço efetivo (por atributo i):
 *   horas produtivas × intensidade × esforço/hora × [grupo de qualidade] × [grupo de predisposição]
 *   × [grupo de condição] × repetição × adequação_i × velocidade da campanha    (total recortado)
 *   × peso_i da distribuição
 * Ganho: curva de retornos decrescentes (curve.ts). Parte do esforço fica pendente de consolidação.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import {
  AttributeRules,
  ConsolidationRules,
  EnergyRules,
  FIXED_SCALE,
  KnowledgeRules,
  TrainingRules,
} from '@/data/rules/mechanicsRules';
import { findActivity, type ActivityDefinition } from '@/data/rules/activities';
import type { CharacterMechanics, Modifier } from '@/services/validation/mechanicsSchemas';
import { activeTalentEffects, attributeCeiling, scaledMultiplier, type EngineCharacter, type EngineContext } from './character';
import { attributeView, type FatigueKind } from './attributes';
import { clamp, fromUnits, gainUnits, isSafeNumber } from './curve';
import { addTrainingExperience, experienceTotal } from './experience';
import { applyKnowledgeGain, knowledgeScore, stageRank } from './knowledge';
import { addModifier, advanceModifiers, resolveValue } from './modifiers';
import { evaluateMethod, recordMethodResult as recordResult } from './methods';
import { drawer } from './random';
import {
  energyAvailable,
  energyState,
  fatigueAccrual,
  fatigueProductivity,
  healthMax,
  healthState,
  normalizeVitals,
} from './vitals';
import type { EventDraft } from './events';

export type Intensity = keyof typeof TrainingRules.intensity;
export type Quality = keyof typeof TrainingRules.quality;
export type Guidance = keyof typeof TrainingRules.guidance;
export type Resources = keyof typeof TrainingRules.resources;
export type Environment = keyof typeof TrainingRules.environment;

export interface TrainingRequest {
  operationId: string;
  activityId: string;
  hours: number;
  intensity: Intensity;
  /** Nível de desafio na escala de atributos, ou 'adaptive' (≈ nível atual do atributo principal). */
  difficulty: number | 'adaptive';
  quality: Quality;
  guidance: Guidance;
  resources: Resources;
  environment: Environment;
  methodId?: string | null;
  /** Assunto do conhecimento (id simples); padrão da atividade quando ausente. */
  subject?: string;
}

export interface FactorLine {
  id: string;
  label: string;
  value: number;
  note?: string;
}

export interface AttributeGainLine {
  attribute: AttributeId;
  weight: number;
  adequacy: number;
  predisposition: number;
  effort: number;
  immediateEffort: number;
  pendingEffort: number;
  gain: number;
  before: number;
  after: number;
  limited: boolean;
}

export interface TrainingBreakdown {
  activity: ActivityDefinition;
  challenge: number;
  primary: AttributeId;
  productiveHours: number;
  factors: FactorLine[];
  totalMultiplier: number;
  failureChance: number;
  failed: boolean;
  lines: AttributeGainLine[];
  energyCost: number;
  fatigue: Record<FatigueKind, number>;
  experiencePoints: number;
  knowledge: { area: string; subject: string; theoryEffort: number; practiceEffort: number } | null;
  notes: string[];
}

export type TrainingOutcome =
  | { ok: true; mechanics: CharacterMechanics; breakdown: TrainingBreakdown; events: EventDraft[] }
  | { ok: false; code: string; message: string };

const fail = (code: string, message: string): TrainingOutcome => ({ ok: false, code, message });

/** Valida pesos da distribuição: não negativos, sem sorte, soma 1. */
export function validateDistribution(d: Partial<Record<AttributeId, number>>): string | null {
  const entries = Object.entries(d) as Array<[AttributeId, number]>;
  if (entries.length === 0) return 'Distribuição vazia.';
  for (const [a, w] of entries) {
    if (!ATTRIBUTE_IDS.includes(a)) return `Atributo desconhecido: ${a}.`;
    if (!isSafeNumber(w) || w < 0) return 'Pesos devem ser números não negativos.';
    if (a === 'luck' && w > 0) return 'Sorte não é treinável por atividades.';
  }
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (Math.abs(total - 1) > 1e-6) return 'A soma da distribuição deve ser 100%.';
  return null;
}

/** Interpola a curva de adequação (r = (desafio+s)/(nível+s)). */
export function adequacyFactor(challenge: number, level: number): number {
  const s = TrainingRules.adequacySmoothing;
  const r = (challenge + s) / (Math.max(0, level) + s);
  const pts = TrainingRules.adequacyCurve;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return 1;
  if (r <= first[0]) return first[1];
  if (r >= last[0]) return last[1];
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    if (a && b && r <= b[0]) return a[1] + ((b[1] - a[1]) * (r - a[0])) / (b[0] - a[0]);
  }
  return last[1];
}

export const challengeRatio = (challenge: number, level: number) =>
  (challenge + TrainingRules.adequacySmoothing) / (Math.max(0, level) + TrainingRules.adequacySmoothing);

export function productiveHours(hours: number, cap: number): number {
  if (hours <= cap) return hours;
  return cap + Math.min(hours - cap, cap) * TrainingRules.overtimeYield;
}

/** Fator de eficiência energética por controle: 1 − desperdício × E(C), E(C) = Emax·C/(C+K). */
export const controlEfficiency = (control: number) => (EnergyRules.efficiencyMax * Math.max(0, control)) / (Math.max(0, control) + EnergyRules.efficiencyK);

export function primaryAttribute(activity: ActivityDefinition): AttributeId {
  let best: AttributeId = 'intelligence';
  let w = -1;
  for (const [a, v] of Object.entries(activity.distribution) as Array<[AttributeId, number]>) if (v > w) [best, w] = [a, v];
  return best;
}

function learningTalentFactor(c: Pick<EngineCharacter, 'traits'>, activity: ActivityDefinition, attr: AttributeId | null): number {
  let m = 1;
  for (const { effect, strength } of activeTalentEffects(c.traits)) {
    if (effect.type !== 'learning') continue;
    const byCategory = effect.categories?.includes(activity.category) ?? false;
    const byArea = activity.affinityArea !== undefined && (effect.areas?.includes(activity.affinityArea) ?? false);
    const byAttr = attr !== null && (effect.attributes?.includes(attr) ?? false);
    const scoped = effect.categories || effect.areas || effect.attributes;
    if (!scoped || byCategory || byArea || byAttr) m *= scaledMultiplier(effect.multiplier, strength);
  }
  return m;
}

function familiarityKey(req: TrainingRequest) {
  return req.subject ? `${req.activityId}:${req.subject}` : req.activityId;
}

/**
 * Passagem de tempo AUTORIZADA (horas de jogo): expira modificadores, reduz a familiaridade
 * recente (repetição) e o esforço pendente não consolidado. Nunca usa o relógio real.
 */
export function passTime(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, hours: number): { mechanics: CharacterMechanics; expired: Modifier[] } {
  const m = c.mechanics;
  if (!(hours > 0)) return { mechanics: m, expired: [] };
  const { modifiers, expired } = advanceModifiers(m.modifiers, hours);
  const decay = Math.exp(-hours / TrainingRules.repetition.decayHours);
  const familiarity: CharacterMechanics['familiarity'] = {};
  for (const [k, v] of Object.entries(m.familiarity)) {
    const load = Math.round(v.load * decay * 100) / 100;
    if (load >= 0.05) familiarity[k] = { ...v, load };
  }
  let memory = 1;
  for (const { effect, strength } of activeTalentEffects(c.traits))
    if (effect.type === 'consolidation') memory *= 1 - (1 - effect.pendingDecayFactor) * strength;
  const keep = Math.pow(1 - ConsolidationRules.pendingDecayPerDay * memory, hours / 24);
  const attributes = { ...m.attributes };
  for (const a of ATTRIBUTE_IDS) {
    const s = attributes[a];
    if (s.pending > 0) attributes[a] = { ...s, pending: Math.floor(s.pending * keep) };
  }
  return { mechanics: { ...m, modifiers, familiarity, attributes }, expired };
}

/** Calcula (sem aplicar) o resultado de um treino. `roll` = valor aleatório para falha. */
export function planTraining(c: EngineCharacter, req: TrainingRequest, roll: number | null): { ok: true; breakdown: TrainingBreakdown } | { ok: false; code: string; message: string } {
  const activity = findActivity(req.activityId);
  if (!activity) return { ok: false, code: 'unknown-activity', message: 'Atividade inexistente.' };
  const distErr = validateDistribution(activity.distribution);
  if (distErr) return { ok: false, code: 'invalid-distribution', message: distErr };
  if (!isSafeNumber(req.hours) || req.hours <= 0 || req.hours > TrainingRules.maxSessionHours)
    return { ok: false, code: 'invalid-duration', message: `Duração inválida: informe entre 0 e ${TrainingRules.maxSessionHours} horas.` };
  if (!(req.intensity in TrainingRules.intensity) || !(req.quality in TrainingRules.quality) || !(req.guidance in TrainingRules.guidance)
    || !(req.resources in TrainingRules.resources) || !(req.environment in TrainingRules.environment))
    return { ok: false, code: 'invalid-parameters', message: 'Parâmetros de treino inválidos.' };
  if (req.difficulty !== 'adaptive' && (!isSafeNumber(req.difficulty) || req.difficulty < 0 || req.difficulty > AttributeRules.techMax))
    return { ok: false, code: 'invalid-difficulty', message: 'Dificuldade inválida.' };
  if (req.subject !== undefined && !/^[a-z0-9][a-z0-9-]{0,63}$/.test(req.subject))
    return { ok: false, code: 'invalid-subject', message: 'Assunto inválido (use letras minúsculas, números e hífens).' };

  const m = c.mechanics;
  const notes: string[] = [];
  // Pré-requisitos (rigor da dificuldade da campanha).
  if (activity.requiresGuidance && req.guidance === 'none') {
    if (m.rulesConfig.prerequisiteRigor === 'strict') return { ok: false, code: 'requires-guidance', message: 'Esta atividade exige orientação nas regras desta campanha.' };
    notes.push('Atividade normalmente orientada: sem orientação, o risco é maior.');
  }
  if (activity.resources?.length && req.resources === 'none')
    return { ok: false, code: 'missing-resources', message: `Recursos necessários: ${activity.resources.join(', ')}.` };
  const hState = healthState(c);
  if (hState === 'incapacitated' || (hState === 'critical' && activity.loads.physical > 0.3))
    return { ok: false, code: 'health', message: 'Condição de saúde não permite esta atividade.' };

  const loads = activity.loads;
  const fatigueP = fatigueProductivity(m, loads);
  if (fatigueP.combined >= 95) return { ok: false, code: 'exhausted', message: 'Exausto: é preciso descansar antes de continuar.' };

  const primary = primaryAttribute(activity);
  const primaryView = attributeView(c, primary);
  const challenge = req.difficulty === 'adaptive' ? Math.max(1, primaryView.consolidated * 1.05) : req.difficulty;

  // Fatores comuns.
  const intensity = TrainingRules.intensity[req.intensity];
  const pHours = productiveHours(req.hours, activity.productiveHours);
  const method = req.methodId ? m.methods.find((x) => x.id === req.methodId) : undefined;
  if (req.methodId && !method) return { ok: false, code: 'unknown-method', message: 'Método de treino inexistente.' };
  const methodEval = evaluateMethod(method, req.guidance !== 'none');
  notes.push(...methodEval.notes);

  const [qLo, qHi] = TrainingRules.groups.quality;
  const qualityRaw = TrainingRules.quality[req.quality] * TrainingRules.guidance[req.guidance] * TrainingRules.resources[req.resources] * methodEval.factor;
  const qualityGroup = clamp(qualityRaw, qLo, qHi);

  const area = activity.affinityArea;
  const affinity = area
    ? 1 + TrainingRules.affinity.specificPerLevel * (c.traits.affinities.areas[area] ?? 0)
    : 1 + TrainingRules.affinity.generalPerLevel * c.traits.affinities.general;
  const affAttr = activity.magical
    ? 1 + (TrainingRules.magicalAffinityAttr.max * attributeView(c, 'magicalAffinity').effective) / (attributeView(c, 'magicalAffinity').effective + TrainingRules.magicalAffinityAttr.scale)
    : 1;

  let energyFactor = 1;
  if (activity.magical) energyFactor = EnergyRules.lowEnergyFactor[energyState(c)];
  const healthFactor = clamp(0.4 + 0.6 * (m.vitals.healthCenti / 100 / healthMax(c)), 0.4, 1);
  const [cLo, cHi] = TrainingRules.groups.condition;
  // Modificadores de aprendizado (ex.: sobrecarga por excesso de treino) entram na condição.
  const learningMod = resolveValue(1, 'learning', m.modifiers, { techMax: 2 }).effective;
  const conditionGroup = clamp(
    fatigueP.factor * healthFactor * TrainingRules.environment[req.environment] * (activity.magical ? Math.max(0.1, energyFactor) : 1) * learningMod,
    cLo,
    cHi,
  );

  // Fundamentos: conhecimento prévio + experiência na área (iniciantes rendem menos até formar base).
  const fr = TrainingRules.foundation;
  let foundation = 1;
  if (activity.knowledge || activity.experience) {
    const kArea = activity.knowledge?.area;
    const kScore = kArea ? m.knowledge.filter((x) => x.area === kArea).reduce((sum, x) => sum + knowledgeScore(x), 0) : 0;
    const eScore = activity.experience ? experienceTotal(m.experience, [activity.experience]) * fr.experienceWeight : 0;
    foundation = fr.floor + (1 - fr.floor) * Math.min(1, (kScore + eScore) / fr.reference);
  }

  const famKey = familiarityKey(req);
  const fam = m.familiarity[famKey];
  const progressive = fam ? Math.abs(challenge - fam.lastDifficulty) / Math.max(1, fam.lastDifficulty) >= TrainingRules.repetition.progressiveChange : true;
  const deliberate = methodEval.deliberate || progressive;
  const load = (fam?.load ?? 0) * (deliberate ? TrainingRules.repetition.deliberateLoadFactor : 1);
  const repetition = Math.max(deliberate ? TrainingRules.repetition.deliberateFloor : TrainingRules.repetition.floor, 1 / Math.sqrt(1 + load / TrainingRules.repetition.h0));

  const speed = m.rulesConfig.progressionSpeed;

  // Falha por dificuldade excessiva (determinística via sorteio mecânico).
  const r = challengeRatio(challenge, primaryView.consolidated);
  const f = TrainingRules.failure;
  const failureChance = r <= f.start ? 0 : Math.min(f.max, (r - f.start) * f.slope) * TrainingRules.guidanceFailureReduction[req.guidance] * clamp(m.rulesConfig.riskScale, 0.5, 1.5);
  const failed = failureChance > 0 && roll !== null && roll < failureChance;
  const failureFactor = failed ? f.effortOnFailure : 1;

  const [pLo, pHi] = TrainingRules.groups.predisposition;
  const [tLo, tHi] = TrainingRules.groups.total;
  const effortBase = pHours * intensity.effort * TrainingRules.baseEffortPerHour;
  const consolidationShare = clamp(activity.consolidationShare - methodEval.consolidationBonus, 0, 1);

  const lines: AttributeGainLine[] = [];
  let totalMultiplierPrimary = 1;
  for (const [attr, weight] of Object.entries(activity.distribution) as Array<[AttributeId, number]>) {
    if (!(weight > 0)) continue;
    const view = attr === primary ? primaryView : attributeView(c, attr);
    const adequacy = adequacyFactor(challenge, view.consolidated);
    const predisposition = clamp(affinity * affAttr * learningTalentFactor(c, activity, attr) * m.learningSpeed, pLo, pHi);
    const total = clamp(qualityGroup * predisposition * conditionGroup * foundation * repetition * adequacy * speed * failureFactor, tLo, tHi);
    if (attr === primary) totalMultiplierPrimary = total;
    const effort = effortBase * total * weight;
    const pendingEffort = effort * consolidationShare;
    const immediateEffort = effort - pendingEffort;
    const ceiling = attributeCeiling(c, attr);
    const gain = gainUnits(view.units, immediateEffort, ceiling) / FIXED_SCALE;
    lines.push({
      attribute: attr, weight, adequacy, predisposition, effort, immediateEffort, pendingEffort, gain,
      before: fromUnits(view.units), after: fromUnits(view.units) + gain, limited: ceiling !== null && fromUnits(view.units) + gain >= ceiling - 1e-9,
    });
  }

  // Energia: proporcional ao desafio; o controle reduz apenas o desperdício evitável.
  let energyCost = 0;
  if (activity.magical && activity.energyFactor > 0) {
    const control = attributeView(c, 'magicalControl').effective;
    const efficiency = 1 - EnergyRules.wasteShare * controlEfficiency(control);
    energyCost = TrainingRules.energyRatePerHour * activity.energyFactor * intensity.effort * req.hours * Math.max(1, challenge) * efficiency;
    energyCost = Math.round(energyCost * 100) / 100;
    if (energyCost > energyAvailable(m) + 1e-9)
      return { ok: false, code: 'insufficient-energy', message: `Energia insuficiente: necessário ${energyCost.toFixed(2)} PM, disponível ${energyAvailable(m).toFixed(2)} PM.` };
  }

  const overtime = Math.max(0, req.hours - activity.productiveHours);
  const fatigueHours = req.hours - overtime + overtime * TrainingRules.overtimeFatigue;
  const fatigue = fatigueAccrual(c, loads, fatigueHours, intensity.fatigue, failed ? f.fatigueOnFailure : 1);
  const adequacyPrimary = adequacyFactor(challenge, primaryView.consolidated);
  const experiencePoints = activity.experience ? req.hours * TrainingRules.experiencePerHour * adequacyPrimary * (failed ? 0.6 : 1) * intensity.effort : 0;

  let knowledge: TrainingBreakdown['knowledge'] = null;
  if (activity.knowledge) {
    const intel = attributeView(c, 'intelligence').effective;
    const practiceAttr = Math.max(attributeView(c, 'magicalControl').effective, attributeView(c, 'agility').effective);
    let theoryTalent = 1;
    for (const { effect, strength } of activeTalentEffects(c.traits)) if (effect.type === 'knowledge-theory') theoryTalent *= scaledMultiplier(effect.multiplier, strength);
    const kEffort = effortBase * clamp(qualityGroup * conditionGroup * repetition * speed * failureFactor * Math.max(adequacyPrimary, 0.5), tLo, tHi) * KnowledgeRules.effortShare;
    knowledge = {
      area: activity.knowledge.area,
      subject: req.subject ?? activity.knowledge.defaultSubject,
      theoryEffort: kEffort * activity.knowledge.theory * (1 + (KnowledgeRules.intelligenceBonus.max * intel) / (intel + KnowledgeRules.intelligenceBonus.scale)) * theoryTalent,
      practiceEffort: kEffort * activity.knowledge.practice * (1 + (KnowledgeRules.practiceBonus.max * practiceAttr) / (practiceAttr + KnowledgeRules.practiceBonus.scale)),
    };
  }

  const factors: FactorLine[] = [
    { id: 'hours', label: 'Horas produtivas', value: pHours, note: req.hours > activity.productiveHours ? `Além de ${activity.productiveHours} h o rendimento cai.` : undefined },
    { id: 'intensity', label: 'Intensidade', value: intensity.effort },
    { id: 'quality', label: 'Grupo de qualidade (qualidade × orientação × recursos × método)', value: qualityGroup, note: qualityRaw !== qualityGroup ? 'Limitado pelo teto do grupo.' : undefined },
    { id: 'predisposition', label: 'Predisposição (afinidade × talento × velocidade individual) — atributo principal', value: lines.find((l) => l.attribute === primary)?.predisposition ?? 1 },
    { id: 'condition', label: 'Condição (fadiga × saúde × ambiente × energia × sobrecarga)', value: conditionGroup, note: learningMod < 1 ? 'Sobrecarga por excesso de treino reduz o aprendizado.' : undefined },
    { id: 'foundation', label: 'Fundamentos (conhecimento e experiência prévios na área)', value: foundation, note: foundation < 1 ? 'Base ainda em formação: estudar e praticar a área melhora o rendimento.' : undefined },
    { id: 'repetition', label: 'Repetição', value: repetition, note: deliberate ? 'Prática deliberada ou desafio progressivo reduz a estagnação.' : 'Atividade repetida sem ajuste: rendimento decrescente.' },
    { id: 'adequacy', label: 'Adequação da dificuldade (atributo principal)', value: adequacyPrimary, note: r > 1.3 ? 'Difícil demais para o nível atual.' : r < 0.85 ? 'Fácil demais: serve para manutenção.' : 'Desafio adequado.' },
    { id: 'speed', label: 'Velocidade de progressão da campanha', value: speed },
  ];
  if (failed) factors.push({ id: 'failure', label: 'Falha na execução', value: failureFactor });

  return {
    ok: true,
    breakdown: {
      activity, challenge, primary, productiveHours: pHours, factors, totalMultiplier: totalMultiplierPrimary, failureChance, failed, lines,
      energyCost, fatigue, experiencePoints, knowledge, notes,
    },
  };
}

/** Executa o treino (sem idempotência/eventos de rank: ver commands.ts). */
export function applyTraining(c: EngineCharacter, req: TrainingRequest, ctx: EngineContext): TrainingOutcome {
  const rng = drawer(c.mechanics.rng, 'mechanical');
  const preview = planTraining(c, req, null);
  if (!preview.ok) return fail(preview.code, preview.message);
  const roll = preview.breakdown.failureChance > 0 ? rng.next() : null;
  const planned = roll === null ? preview : planTraining(c, req, roll);
  if (!planned.ok) return fail(planned.code, planned.message);
  const b = planned.breakdown;
  const m0 = c.mechanics;
  const events: EventDraft[] = [];

  // Atributos.
  const attributes = { ...m0.attributes };
  for (const line of b.lines) {
    const s = attributes[line.attribute];
    const gainU = Math.round(line.gain * FIXED_SCALE);
    attributes[line.attribute] = {
      units: Math.min(AttributeRules.techMax * FIXED_SCALE, s.units + gainU),
      pending: Math.min(1e12, s.pending + Math.floor(line.pendingEffort * FIXED_SCALE)),
    };
    if (Math.floor(line.after) > Math.floor(line.before))
      events.push({ type: 'attribute-developed', origin: b.activity.id, before: { [line.attribute]: Math.floor(line.before) }, after: { [line.attribute]: Math.floor(line.after) }, reason: b.activity.name });
    if (line.limited && attributeCeiling(c, line.attribute) !== null)
      events.push({ type: 'limit-reached', origin: b.activity.id, after: { [line.attribute]: Math.floor(line.after) }, reason: 'Próximo do limite individual: novos ganhos são mínimos.' });
  }

  // Vitais.
  const fatigue = { ...m0.vitals.fatigue };
  let excess = 0;
  for (const k of ['physical', 'mental', 'magical'] as const) {
    const raw = Math.round(fatigue[k] + b.fatigue[k] * 100);
    excess += Math.max(0, raw - 10_000) / 100;
    fatigue[k] = Math.min(10_000, raw);
  }
  let healthCenti = m0.vitals.healthCenti;
  let injuries = m0.vitals.injuries;
  let modifiers0 = m0.modifiers;
  if (excess > 0) {
    // Excesso de treino: a fadiga além de 100 vira sobrecarga (consequência coerente, não punição arbitrária).
    const ot = TrainingRules.overtraining;
    healthCenti = Math.max(0, healthCenti - Math.round(healthMax(c) * ot.healthDamagePerExcess * excess * 100));
    const added = addModifier(m0.modifiers, {
      id: `overtraining:${m0.seq + 1}:${req.operationId}`.slice(0, 96), sourceId: 'condition:overtraining', kind: 'fatigue', target: 'learning',
      operation: 'multiply', value: ot.learningMultiplier, remainingHours: ot.hours, stacking: 'limited', stackLimit: ot.maxStacks, label: 'Sobrecarga por excesso de treino',
    });
    if (added.ok) modifiers0 = added.modifiers;
    events.push({ type: 'modifier-applied', origin: 'overtraining', after: { excess: Math.round(excess * 100) / 100 }, reason: 'Treino além do limite de fadiga: aprendizado reduzido por 72 h e desgaste físico.' });
  }
  if (b.failed && b.activity.risk > 0 && rng.next() < b.activity.risk * 5 * m0.rulesConfig.riskScale) {
    const dmg = Math.round(healthMax(c) * 0.06 * 100);
    healthCenti = Math.max(0, healthCenti - dmg);
    injuries = [...injuries, { id: `inj:${m0.seq + 1}`, severity: 'minor' as const, description: `Lesão leve em ${b.activity.name.toLowerCase()}`, sourceId: req.operationId }].slice(-32);
    events.push({ type: 'injury', origin: b.activity.id, after: { health: healthCenti / 100 }, reason: 'Falha em atividade com risco.' });
  }
  const energyCenti = Math.max(0, m0.vitals.energyCenti - Math.round(b.energyCost * 100));
  if (b.energyCost > 0) events.push({ type: 'energy-consumed', origin: b.activity.id, before: { energy: m0.vitals.energyCenti / 100 }, after: { energy: energyCenti / 100 }, reason: 'Custo energético do treino.' });
  events.push({ type: 'fatigue-accumulated', origin: b.activity.id, after: { physical: fatigue.physical / 100, mental: fatigue.mental / 100, magical: fatigue.magical / 100 }, reason: 'Esforço do treino.' });

  // Conhecimento e experiência.
  let knowledge = m0.knowledge;
  if (b.knowledge && b.activity.knowledge) {
    const res = applyKnowledgeGain(knowledge, {
      area: b.activity.knowledge.area, subject: b.knowledge.subject, theoryEffort: b.knowledge.theoryEffort, practiceEffort: b.knowledge.practiceEffort,
      hours: req.hours, date: ctx.worldDate, source: b.activity.name,
    });
    knowledge = res.list;
    if (stageRank(res.after) > stageRank(res.before) && stageRank(res.after) >= stageRank('consolidated'))
      events.push({ type: 'knowledge-consolidated', origin: b.activity.id, before: { stage: res.before }, after: { stage: res.after }, reason: res.record.id });
  }
  const experience = b.activity.experience ? addTrainingExperience(m0.experience, b.activity.experience, b.experiencePoints, ctx.worldDate) : m0.experience;

  // Familiaridade (repetição).
  const key = familiarityKey(req);
  const prev = m0.familiarity[key];
  let familiarity = { ...m0.familiarity, [key]: { load: Math.round(((prev?.load ?? 0) + req.hours) * 100) / 100, lastDifficulty: Math.min(AttributeRules.techMax, b.challenge) } };
  const famKeys = Object.keys(familiarity);
  if (famKeys.length > 64) {
    const sorted = famKeys.sort((x, y) => (familiarity[x]?.load ?? 0) - (familiarity[y]?.load ?? 0));
    familiarity = Object.fromEntries(Object.entries(familiarity).filter(([k]) => !sorted.slice(0, famKeys.length - 64).includes(k)));
  }

  // Recondicionamento: treinar reduz a perda de condicionamento dos atributos trabalhados.
  const trained = new Set(b.lines.map((l) => l.attribute));
  const modifiers = modifiers0.flatMap((mod) => {
    if (mod.kind !== 'deconditioning' || !trained.has(mod.target as AttributeId) || mod.operation !== 'multiply') return [mod];
    const value = Math.min(1, mod.value + TrainingRules.reconditionPerHour * req.hours);
    return value >= 1 ? [] : [{ ...mod, value }];
  });

  let mechanics: CharacterMechanics = {
    ...m0,
    attributes,
    modifiers,
    knowledge,
    experience,
    familiarity,
    vitals: { ...m0.vitals, fatigue, energyCenti, healthCenti, injuries },
    rng: rng.commit(),
  };
  // Métodos: registra eficiência observada.
  if (req.methodId) {
    const gainSum = b.lines.reduce((s, l) => s + l.gain, 0);
    mechanics = {
      ...mechanics,
      methods: mechanics.methods.map((mm) => (mm.id === req.methodId ? recordResult(mm, req.operationId, gainSum / req.hours) : mm)),
    };
  }
  const passed = passTime({ traits: c.traits, mechanics }, req.hours);
  mechanics = passed.mechanics;
  for (const e of passed.expired) events.push({ type: 'modifier-expired', origin: e.sourceId, before: { [e.target]: e.value }, reason: e.label || 'Duração encerrada' });
  mechanics = normalizeVitals({ traits: c.traits, mechanics });
  events.unshift({
    type: b.failed ? 'training-failed' : 'training-completed',
    origin: b.activity.id,
    after: { hours: req.hours, gain: Math.round(b.lines.reduce((s, l) => s + l.gain, 0) * 10_000) / 10_000 },
    reason: b.failed ? `${b.activity.name}: execução falhou (dificuldade excessiva).` : b.activity.name,
  });
  return { ok: true, mechanics, breakdown: b, events };
}
