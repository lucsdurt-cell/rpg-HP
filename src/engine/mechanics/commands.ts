/**
 * Comandos validados do motor — ÚNICA porta de entrada para alterar o estado mecânico.
 * Fluxo transacional: validar → calcular → aplicar limites → atualizar → derivar → eventos.
 * Em caso de erro nada é alterado. Operações com o mesmo `operationId` não são reprocessadas.
 *
 * Contrato com o futuro mestre narrativo (IA): só pode usar AI_ALLOWED_COMMANDS. Não existe
 * comando para "definir atributo", "conceder rank" ou "alterar fórmula": o motor calcula.
 */
import { z } from 'zod';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { MECHANICS_RULES_VERSION } from '@/data/rules/mechanicsRules';
import { EXPERIENCE_CATEGORY_IDS, KNOWLEDGE_AREA_IDS } from '@/data/rules/knowledgeAreas';
import { EVIDENCE_KIND_IDS, EVIDENCE_LEVEL_IDS } from '@/data/rules/rankRules';
import {
  characterMechanicsSchema,
  modifierSchema,
  OUTCOME_IDS,
  PARTICIPATION_IDS,
  rulesConfigSchema,
  trainingMethodSchema,
  type CharacterMechanics,
} from '@/services/validation/mechanicsSchemas';
import { validateMethod } from './methods';

/** Limite de métodos por personagem (o mesmo do esquema persistido). */
const MAX_METHODS = 20;
import { allAttributeViews, consolidatedTotal } from './attributes';
import type { EngineCharacter, EngineContext } from './character';
import { consolidate } from './consolidation';
import { appendEvents, appendSnapshot, buildEvents, rememberOperation, type EventDraft } from './events';
import { recordExperience } from './experience';
import { evaluateAll } from './evaluation';
import { shiftLuck } from './luck';
import { applyInactivity, DECONDITIONING_CAPABILITIES, type DeconditioningCapability } from './maintenance';
import { addModifier, removeModifier } from './modifiers';
import { rankView } from './ranks';
import { applyTraining, passTime, planTraining } from './training';
import { performAction, releaseSustained } from './actions';
import { runNarrativeResolution } from './abilityCheck';
import { CHECK_PROFILES } from '@/data/rules/narrativeRules';
import { applyBlock, timeBlockStepSchema } from '@/engine/time/apply';
import {
  energyAvailable,
  energyMax,
  energyReserved,
  energyState,
  healthCurrent,
  healthMax,
  healthState,
  normalizeVitals,
  overallFatigueState,
  recover,
} from './vitals';

const opId = z.string().min(1).max(96).regex(/^[a-z0-9][a-z0-9:._-]*$/i);
const quality = z.enum(['poor', 'adequate', 'good', 'excellent']);
const environment = z.enum(['adverse', 'normal', 'favorable']);

const trainSchema = z.object({
  type: z.literal('train'),
  operationId: opId,
  activityId: z.string().min(1).max(64),
  hours: z.number().finite().positive().max(16),
  intensity: z.enum(['light', 'moderate', 'intense', 'extreme']),
  difficulty: z.union([z.number().finite().min(0).max(100_000), z.literal('adaptive')]),
  quality,
  guidance: z.enum(['none', 'peer', 'teacher', 'master']),
  resources: z.enum(['none', 'basic', 'good', 'excellent']),
  environment,
  methodId: z.string().max(96).nullable().optional(),
  subject: z.string().max(64).optional(),
});

export const engineCommandSchema = z.discriminatedUnion('type', [
  trainSchema,
  trainSchema.extend({ type: z.literal('preview-training') }),
  z.object({ type: z.literal('rest'), operationId: opId, hours: z.number().finite().positive().max(24), kind: z.enum(['sleep', 'rest', 'active-recovery']), quality, environment }),
  z.object({ type: z.literal('consolidate'), operationId: opId, kind: z.enum(['review', 'spaced-repetition', 'practical-application', 'error-correction']), quality }),
  z.object({
    type: z.literal('perform-action'), operationId: opId, actionId: z.string().min(1).max(64),
    params: z.object({ intensity: z.number(), targets: z.number(), duration: z.number(), mastery: z.number(), adverse: z.boolean(), equipment: z.number() }),
  }),
  z.object({ type: z.literal('release-sustained'), operationId: opId, effectId: z.string().min(1).max(96) }),
  z.object({ type: z.literal('query'), topic: z.enum(['attributes', 'energy', 'conditions', 'knowledge', 'rank', 'evaluations', 'results']) }),
  // Somente regras do motor (nunca a IA):
  z.object({
    type: z.literal('record-experience'), operationId: opId, category: z.enum(EXPERIENCE_CATEGORY_IDS), situation: z.string().max(120),
    complexity: z.number().int().min(1).max(5), participation: z.enum(PARTICIPATION_IDS), outcome: z.enum(OUTCOME_IDS),
    learning: z.string().max(240), eventRef: z.string().min(1).max(120),
  }),
  z.object({ type: z.literal('apply-modifier'), operationId: opId, modifier: modifierSchema.omit({ stacks: true, status: true }) }),
  z.object({ type: z.literal('remove-modifier'), operationId: opId, modifierId: z.string().min(1).max(96) }),
  z.object({
    type: z.literal('register-evidence'), operationId: opId, kind: z.enum(EVIDENCE_KIND_IDS), level: z.enum(EVIDENCE_LEVEL_IDS),
    area: z.enum(KNOWLEDGE_AREA_IDS).nullable(), description: z.string().max(160), sourceRef: z.string().min(1).max(120),
  }),
  /**
   * Cria ou atualiza um método de treino personalizado (etapa 4, §32). Só dados validados: a
   * eficiência vem das etapas reais (avaliação do motor), nunca do nome. Somente o jogador.
   */
  z.object({ type: z.literal('define-method'), operationId: opId, method: trainingMethodSchema.omit({ observedEfficiency: true, results: true }) }),
  z.object({ type: z.literal('change-rules'), operationId: opId, rules: rulesConfigSchema, reason: z.string().min(1).max(160) }),
  z.object({
    type: z.literal('set-ceiling'), operationId: opId, attribute: z.enum(ATTRIBUTE_IDS), ceiling: z.number().int().min(1).max(100_000).nullable(), reason: z.string().min(1).max(160),
  }),
  z.object({
    type: z.literal('inactivity'), operationId: opId, days: z.number().finite().min(0).max(73_000),
    capabilities: z.array(z.enum(Object.keys(DECONDITIONING_CAPABILITIES) as [DeconditioningCapability, ...DeconditioningCapability[]])).min(1),
  }),
  z.object({ type: z.literal('luck-event'), operationId: opId, amount: z.number().finite(), sourceRef: z.string().min(1).max(120) }),
  /**
   * Resolução de um passo narrativo (etapa 6): teste de capacidade opcional + sorteios de reação no
   * fluxo `narrative`. Somente o motor (o mestre/IA nunca decide o resultado). Idempotente.
   */
  z.object({
    type: z.literal('narrative-resolve'), operationId: opId,
    check: z
      .object({
        profile: z.enum(Object.keys(CHECK_PROFILES) as [string, ...string[]]), label: z.string().min(1).max(120),
        difficulty: z.number().finite().min(0).max(1000),
        modifiers: z.array(z.object({ label: z.string().max(80), value: z.number().finite().min(-0.3).max(0.3) })).max(8),
        risky: z.boolean(),
      })
      .nullable(),
    rolls: z.number().int().min(0).max(8),
  }),
  /**
   * Bloco de tempo do calendário (etapa 4): segmentos planejados pelo motor temporal e
   * fechamentos de dia. Com `repeatWeeks > 1`, os passos formam uma semana representativa
   * extrapolada pela curva exata (avanço agrupado). Somente o motor (nunca a IA).
   */
  z.object({
    type: z.literal('time-block'), operationId: opId, label: z.string().min(1).max(120),
    steps: z.array(timeBlockStepSchema).min(1).max(1_500), repeatWeeks: z.number().int().min(1).max(52),
  }),
]);
export type EngineCommand = z.infer<typeof engineCommandSchema>;

/** Comandos que o mestre narrativo (IA) poderá solicitar. Os demais pertencem às regras do motor. */
export const AI_ALLOWED_COMMANDS = ['train', 'preview-training', 'rest', 'consolidate', 'perform-action', 'release-sustained', 'query'] as const;

export type CommandSource = 'player' | 'engine' | 'ai' | 'test';

export type CommandResult =
  | { ok: true; mechanics: CharacterMechanics; changed: boolean; result: unknown; events: EventDraft[] }
  | { ok: false; code: string; message: string };

const reject = (code: string, message: string): CommandResult => ({ ok: false, code, message });

function query(c: EngineCharacter, topic: Extract<EngineCommand, { type: 'query' }>['topic']): unknown {
  switch (topic) {
    case 'attributes':
      return allAttributeViews(c).map((v) => ({ id: v.id, base: v.whole, fraction: v.fraction, effective: Math.floor(v.effective), ceiling: v.ceiling }));
    case 'energy':
      return { current: energyAvailable(c.mechanics) + energyReserved(c.mechanics), max: energyMax(c), reserved: energyReserved(c.mechanics), available: energyAvailable(c.mechanics), state: energyState(c) };
    case 'conditions':
      return { health: healthCurrent(c.mechanics), healthMax: healthMax(c), healthState: healthState(c), fatigue: c.mechanics.vitals.fatigue, fatigueState: overallFatigueState(c.mechanics), injuries: c.mechanics.vitals.injuries };
    case 'knowledge':
      return c.mechanics.knowledge;
    case 'rank':
      return rankView(c);
    case 'evaluations':
      return evaluateAll(c);
    case 'results':
      return c.mechanics.events.slice(-20);
  }
}

function handle(c: EngineCharacter, cmd: EngineCommand, ctx: EngineContext): CommandResult {
  const m = c.mechanics;
  switch (cmd.type) {
    case 'query':
      return { ok: true, mechanics: m, changed: false, result: query(c, cmd.topic), events: [] };
    case 'preview-training': {
      const plan = planTraining(c, { ...cmd, methodId: cmd.methodId ?? null }, null);
      return plan.ok ? { ok: true, mechanics: m, changed: false, result: plan.breakdown, events: [] } : reject(plan.code, plan.message);
    }
    case 'train': {
      const out = applyTraining(c, { ...cmd, methodId: cmd.methodId ?? null }, ctx);
      return out.ok ? { ok: true, mechanics: out.mechanics, changed: true, result: out.breakdown, events: out.events } : reject(out.code, out.message);
    }
    case 'rest': {
      const rec = recover(c, cmd);
      let mechanics = rec.mechanics;
      const events: EventDraft[] = [];
      if (cmd.kind === 'sleep' || cmd.kind === 'rest') {
        const cons = consolidate({ traits: c.traits, mechanics }, cmd.kind === 'sleep' ? 'sleep' : 'rest', cmd.quality, cmd.hours);
        mechanics = cons.mechanics;
        if (Object.keys(cons.converted).length)
          events.push({ type: 'progress-consolidated', origin: cmd.kind, after: Object.fromEntries(Object.entries(cons.converted).map(([k, v]) => [k, Math.round((v ?? 0) * 10_000) / 10_000])), reason: 'Consolidação durante o descanso.' });
      }
      const passed = passTime({ traits: c.traits, mechanics }, cmd.hours);
      mechanics = normalizeVitals({ traits: c.traits, mechanics: passed.mechanics });
      for (const e of passed.expired) events.push({ type: 'modifier-expired', origin: e.sourceId, before: { [e.target]: e.value }, reason: e.label || 'Duração encerrada' });
      if (rec.energyRecovered > 0) events.push({ type: 'energy-recovered', origin: cmd.kind, after: { energy: Math.round(rec.energyRecovered * 100) / 100 }, reason: `${cmd.hours} h de ${cmd.kind === 'sleep' ? 'sono' : 'descanso'}` });
      events.push({ type: 'fatigue-reduced', origin: cmd.kind, after: rec.fatigueReduced, reason: 'Recuperação.' });
      return { ok: true, mechanics, changed: true, result: rec, events };
    }
    case 'consolidate': {
      const cons = consolidate(c, cmd.kind, cmd.quality);
      return {
        ok: true, mechanics: cons.mechanics, changed: true, result: cons,
        events: [{ type: 'progress-consolidated', origin: cmd.kind, after: Object.fromEntries(Object.entries(cons.converted).map(([k, v]) => [k, Math.round((v ?? 0) * 10_000) / 10_000])), reason: 'Evento de consolidação.' }],
      };
    }
    case 'perform-action': {
      const out = performAction(c, cmd.actionId, cmd.params, cmd.operationId);
      return out.ok ? { ok: true, mechanics: out.mechanics, changed: true, result: out, events: out.events } : reject(out.code, out.message);
    }
    case 'release-sustained':
      if (!m.vitals.sustained.some((s) => s.id === cmd.effectId)) return reject('unknown-effect', 'Efeito sustentado inexistente.');
      return { ok: true, mechanics: releaseSustained(m, cmd.effectId), changed: true, result: null, events: [] };
    case 'record-experience': {
      const out = recordExperience(m.experience, { ...cmd, id: `exp:${cmd.operationId}`, date: ctx.worldDate });
      if (!out.ok) return reject(out.code, out.message);
      return { ok: true, mechanics: { ...m, experience: out.list }, changed: true, result: out.record, events: [{ type: 'experience-recorded', origin: cmd.category, after: { points: out.record.pointsCenti / 100 }, reason: cmd.situation }] };
    }
    case 'apply-modifier': {
      const out = addModifier(m.modifiers, cmd.modifier);
      if (!out.ok) return reject(out.code, out.message);
      const mechanics = normalizeVitals({ traits: c.traits, mechanics: { ...m, modifiers: out.modifiers } });
      return { ok: true, mechanics, changed: true, result: out.change, events: [{ type: 'modifier-applied', origin: cmd.modifier.sourceId, after: { [cmd.modifier.target]: cmd.modifier.value, change: out.change }, reason: cmd.modifier.label }] };
    }
    case 'remove-modifier': {
      const out = removeModifier(m.modifiers, cmd.modifierId);
      if (!out.removed) return reject('unknown-modifier', 'Modificador inexistente.');
      const mechanics = normalizeVitals({ traits: c.traits, mechanics: { ...m, modifiers: out.modifiers } });
      return { ok: true, mechanics, changed: true, result: out.removed, events: [{ type: 'modifier-removed', origin: out.removed.sourceId, before: { [out.removed.target]: out.removed.value }, reason: out.removed.label }] };
    }
    case 'register-evidence': {
      const ev = { id: `evd:${cmd.operationId}`, kind: cmd.kind, level: cmd.level, area: cmd.area, description: cmd.description, verifiedBy: 'engine-rule' as const, sourceRef: cmd.sourceRef, date: ctx.worldDate };
      return { ok: true, mechanics: { ...m, evidence: [...m.evidence, ev].slice(-200) }, changed: true, result: ev, events: [{ type: 'evidence-registered', origin: cmd.sourceRef, after: { kind: cmd.kind, level: cmd.level }, reason: cmd.description }] };
    }
    case 'define-method': {
      const v = validateMethod({ ...cmd.method, observedEfficiency: null, results: [] });
      if (!v.ok) return reject('invalid-method', v.message);
      const existing = m.methods.find((x) => x.id === v.method.id);
      if (!existing && m.methods.length >= MAX_METHODS) return reject('too-many-methods', `Limite de ${MAX_METHODS} métodos atingido.`);
      // Atualizar preserva os resultados observados (histórico real do método).
      const method = existing ? { ...v.method, observedEfficiency: existing.observedEfficiency, results: existing.results } : v.method;
      const methods = existing ? m.methods.map((x) => (x.id === method.id ? method : x)) : [...m.methods, method];
      return { ok: true, mechanics: { ...m, methods }, changed: true, result: { method, created: !existing }, events: [] };
    }
    case 'change-rules': {
      const entry = { operationId: cmd.operationId, date: ctx.worldDate, before: m.rulesConfig, after: cmd.rules, reason: cmd.reason };
      return {
        ok: true, mechanics: { ...m, rulesConfig: cmd.rules, rulesHistory: [...m.rulesHistory, entry].slice(-50) }, changed: true, result: entry,
        events: [{ type: 'rules-changed', origin: 'campaign', before: { ...m.rulesConfig }, after: { ...cmd.rules }, reason: cmd.reason }],
      };
    }
    case 'set-ceiling':
      return {
        ok: true, mechanics: { ...m, ceilingOverrides: { ...m.ceilingOverrides, [cmd.attribute]: cmd.ceiling } }, changed: true, result: null,
        events: [{ type: 'rules-changed', origin: 'ceiling', after: { [cmd.attribute]: cmd.ceiling === null ? 'sem limite' : cmd.ceiling }, reason: cmd.reason }],
      };
    case 'inactivity': {
      const out = applyInactivity(m, cmd.days, cmd.capabilities);
      return out.ok
        ? { ok: true, mechanics: out.mechanics, changed: true, result: null, events: [{ type: 'deconditioning', origin: 'inactivity', after: { days: cmd.days }, reason: cmd.capabilities.join(', ') }] }
        : reject('invalid-inactivity', out.message);
    }
    case 'time-block': {
      const out = applyBlock(c, cmd.steps, cmd.repeatWeeks, cmd.operationId, ctx);
      const minutes = out.result.trainedMinutes * cmd.repeatWeeks;
      return {
        ok: true, mechanics: out.mechanics, changed: true, result: out.result,
        events: minutes > 0 ? [{ type: 'training-completed', origin: 'calendario', after: { minutes }, reason: cmd.label }] : [],
      };
    }
    case 'narrative-resolve': {
      const out = runNarrativeResolution(c, cmd.check, cmd.rolls);
      return { ok: true, mechanics: out.mechanics, changed: true, result: { check: out.check, grade: out.grade, rolls: out.rolls }, events: [] };
    }
    case 'luck-event': {
      const out = shiftLuck(c, cmd.amount);
      return out.ok
        ? { ok: true, mechanics: out.mechanics, changed: true, result: out, events: [{ type: 'luck-shift', origin: cmd.sourceRef, before: { luck: out.before }, after: { luck: out.after }, reason: 'Evento especial validado.' }] }
        : reject('invalid-luck', out.message);
    }
  }
}

/**
 * Executa um comando como transação. Rejeita duplicatas (idempotência), valida o estado
 * resultante e só então registra eventos, histórico, mudanças de rank e o operationId.
 */
export function executeCommand(c: EngineCharacter, raw: unknown, ctx: EngineContext, source: CommandSource = 'player'): CommandResult {
  const parsed = engineCommandSchema.safeParse(raw);
  if (!parsed.success) return reject('invalid-command', `Comando inválido: ${parsed.error.issues[0]?.message ?? 'formato desconhecido'}.`);
  const cmd = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_COMMANDS as readonly string[]).includes(cmd.type))
    return reject('forbidden-for-ai', 'O mestre narrativo não pode executar este comando: ele pertence às regras do motor.');
  if ('operationId' in cmd && c.mechanics.processedOperations.includes(cmd.operationId))
    return reject('duplicate-operation', 'Esta operação já foi processada (nenhum ganho duplicado).');

  let out: CommandResult;
  try {
    out = handle(c, cmd, ctx);
  } catch (e) {
    return reject('engine-error', `Falha interna do motor: ${e instanceof Error ? e.message : 'erro desconhecido'}. Estado preservado.`);
  }
  if (!out.ok || !out.changed || !('operationId' in cmd)) return out;

  const before = { traits: c.traits, mechanics: c.mechanics };
  const after = { traits: c.traits, mechanics: out.mechanics };
  const drafts = [...out.events];
  const rb = rankView(before);
  const ra = rankView(after);
  let rankChanges = out.mechanics.history.rankChanges;
  if (ra.numeric !== rb.numeric) {
    drafts.push({ type: 'numeric-tier-reached', origin: 'rank', before: { tier: rb.numeric }, after: { tier: ra.numeric, total: ra.total }, reason: ra.summary });
    rankChanges = [...rankChanges, { seq: c.mechanics.seq + 1, date: ctx.worldDate, from: rb.numeric, to: ra.numeric, kind: 'numeric' as const }].slice(-50);
  }
  if (ra.consolidated !== rb.consolidated) {
    drafts.push({ type: 'rank-consolidated', origin: 'rank', before: { rank: rb.consolidated }, after: { rank: ra.consolidated }, reason: ra.summary });
    rankChanges = [...rankChanges, { seq: c.mechanics.seq + 1, date: ctx.worldDate, from: rb.consolidated, to: ra.consolidated, kind: 'consolidated' as const }].slice(-50);
  }
  const events = buildEvents(c.mechanics, drafts, cmd.operationId, ctx.worldDate);
  let mechanics: CharacterMechanics = {
    ...out.mechanics,
    seq: c.mechanics.seq + 1,
    events: appendEvents(out.mechanics.events, events),
    processedOperations: rememberOperation(out.mechanics.processedOperations, cmd.operationId),
    history: { ...out.mechanics.history, rankChanges },
  };
  mechanics = { ...mechanics, history: appendSnapshot(mechanics, ctx.worldDate) };
  const valid = characterMechanicsSchema.safeParse(mechanics);
  if (!valid.success) return reject('integrity', `Resultado rejeitado por integridade numérica (${valid.error.issues[0]?.path.join('.') ?? ''}). Estado preservado.`);
  if (consolidatedTotal(after) < 0) return reject('integrity', 'Total inválido.');
  return { ...out, mechanics: valid.data, events: drafts };
}

export const ENGINE_RULES_VERSION = MECHANICS_RULES_VERSION;
