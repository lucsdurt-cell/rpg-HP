/**
 * Comandos da memória (§94, §97): toda escrita da memória passa por aqui — validação Zod,
 * regras de autoridade e permissões por origem. Puro: devolve os registros a gravar; quem grava é
 * o serviço de persistência (numa transação).
 *
 * A futura IA (origem "ai") só pode registrar memórias/conhecimento NÃO confirmados, registrar
 * pessoas encontradas e propor resumos. Nunca cria fatos, promessas passadas, conhecimentos
 * confirmados, nem resolve promessas, edita registros ou reativa projetos.
 */
import { z } from 'zod';
import {
  ACCESS_IDS, CONSEQUENCE_KIND_IDS, IMPORTANCE_IDS, JOURNAL_KIND_IDS, KNOWLEDGE_ORIGIN_IDS, MEMORY_KIND_IDS, OBJECTIVE_HORIZON_IDS,
  PROMISE_STATE_IDS, RELATIONSHIP_EVENT_IDS, TRUTH_IDS, recordIdSchema, refSchema, visibilitySchema,
  type MemoryEntry, type MemoryVisibility,
} from '@/services/validation/memorySchemas';
import { worldMinuteSchema } from '@/services/validation/timeSchemas';
import type { ChangeInput } from './archive';
import type { EntryInput } from './records';
import { applyPromiseTransition, checkPromiseTransition, type PromiseEntry } from './promises';

export type MemorySource = 'player' | 'engine' | 'narrative' | 'ai' | 'system';
export const AI_ALLOWED_MEMORY_COMMANDS = ['record-memory', 'record-knowledge', 'record-person', 'propose-summary'] as const;

const tl = (n: number) => z.string().trim().min(1).max(n);
const t = (n: number) => z.string().max(n);
const vis = visibilitySchema.partial().optional();
const common = {
  operationId: z.string().min(1).max(120),
  at: worldMinuteSchema.nullable(),
  importance: z.enum(IMPORTANCE_IDS).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  entities: z.array(recordIdSchema).max(80).optional(),
  location: t(120).optional(),
  visibility: vis,
  refs: z.array(refSchema).max(60).optional(),
};

export const memoryCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('record-memory'), ...common, ownerId: recordIdSchema, title: tl(200), text: t(4000), memoryKind: z.enum(MEMORY_KIND_IDS), truth: z.enum(TRUTH_IDS), confidence: z.number().int().min(0).max(100) }),
  z.object({ type: z.literal('record-knowledge'), ...common, holderId: recordIdSchema, subject: refSchema, how: z.enum(KNOWLEDGE_ORIGIN_IDS), fromId: recordIdSchema.nullable(), belief: z.enum(TRUTH_IDS), title: tl(200) }),
  z.object({ type: z.literal('record-fact'), ...common, entityId: recordIdSchema, property: tl(60), value: z.union([t(200), z.number().finite(), z.boolean(), z.null()]), title: tl(200), exclusive: z.boolean() }),
  z.object({ type: z.literal('record-event'), ...common, title: tl(200), text: t(4000), category: z.enum(['personal', 'historical', 'narrative', 'discovery', 'knowledge', 'relationship']), milestone: z.boolean(), causes: z.array(recordIdSchema).max(20).optional() }),
  z.object({
    type: z.literal('record-decision'), ...common, title: tl(200), situation: t(1000), participants: z.array(recordIdSchema).max(40),
    options: z.array(z.object({ id: recordIdSchema, label: tl(200), available: z.boolean() })).max(12), choiceId: recordIdSchema.nullable(),
    customAction: t(1000), result: t(1000), immediate: z.array(t(300)).max(20),
  }),
  z.object({ type: z.literal('record-consequence'), ...common, title: tl(200), text: t(2000), decisionId: recordIdSchema.nullable(), consequenceKind: z.enum(CONSEQUENCE_KIND_IDS), condition: t(300), dueAt: worldMinuteSchema.nullable(), knownToProtagonist: z.boolean() }),
  z.object({ type: z.literal('resolve-consequence'), operationId: z.string().min(1).max(120), id: recordIdSchema, state: z.enum(['resolved', 'cancelled']), at: worldMinuteSchema, note: t(300) }),
  z.object({ type: z.literal('record-promise'), ...common, authorId: recordIdSchema, recipientId: recordIdSchema, content: tl(600), context: t(600), conditions: t(300), deadline: worldMinuteSchema.nullable(), witnesses: z.array(recordIdSchema).max(40) }),
  z.object({ type: z.literal('resolve-promise'), operationId: z.string().min(1).max(120), id: recordIdSchema, to: z.enum(PROMISE_STATE_IDS).exclude(['active']), at: worldMinuteSchema, note: t(300), evidence: z.array(refSchema).max(10), correction: z.boolean() }),
  z.object({ type: z.literal('record-objective'), ...common, ownerId: recordIdSchema, title: tl(200), text: t(2000), horizon: z.enum(OBJECTIVE_HORIZON_IDS) }),
  z.object({ type: z.literal('set-objective-state'), operationId: z.string().min(1).max(120), id: recordIdSchema, state: z.enum(['active', 'completed', 'abandoned']), at: worldMinuteSchema, reason: t(300) }),
  z.object({ type: z.literal('create-note'), ...common, title: tl(200), body: t(20_000), entryKind: z.enum(JOURNAL_KIND_IDS).extract(['player-note', 'character-note']) }),
  z.object({ type: z.literal('edit-note'), operationId: z.string().min(1).max(120), id: recordIdSchema, title: tl(200), body: t(20_000), tags: z.array(z.string().trim().min(1).max(40)).max(30), reason: t(200) }),
  z.object({ type: z.literal('set-pinned'), operationId: z.string().min(1).max(120), id: recordIdSchema, pinned: z.boolean() }),
  z.object({ type: z.literal('set-memory-access'), operationId: z.string().min(1).max(120), id: recordIdSchema, access: z.enum(ACCESS_IDS), at: worldMinuteSchema, reason: t(200) }),
  z.object({ type: z.literal('record-person'), ...common, characterId: recordIdSchema, knownName: tl(120), aliases: z.array(t(80)).max(20), knownInfo: z.array(t(200)).max(40) }),
  z.object({ type: z.literal('record-item'), ...common, title: tl(200), origin: t(300), ownerId: recordIdSchema.nullable(), itemLocation: t(120) }),
  z.object({ type: z.literal('record-relationship-event'), ...common, aId: recordIdSchema, bId: recordIdSchema, eventKind: z.enum(RELATIONSHIP_EVENT_IDS), title: tl(200), text: t(1000) }),
  z.object({ type: z.literal('propose-summary'), operationId: z.string().min(1).max(120), at: worldMinuteSchema, title: tl(200), text: t(4000), refs: z.array(refSchema).max(60) }),
]);
export type MemoryCommand = z.infer<typeof memoryCommandSchema>;

export interface MemoryCommandContext {
  campaignId: string;
  protagonistId: string;
  now: number;
  /** Registro atual quando o comando altera algo existente. */
  existing: MemoryEntry | null;
}

export type MemoryCommandResult =
  | { ok: true; create: EntryInput[]; update: MemoryEntry | null; changes: ChangeInput[] }
  | { ok: false; code: string; message: string };

const fail = (code: string, message: string): MemoryCommandResult => ({ ok: false, code, message });
const slug = (s: string) => s.replace(/[^a-z0-9:_.-]/gi, '-').slice(0, 80);
const vOf = (v: Partial<MemoryVisibility> | undefined, fallback: MemoryVisibility['level'], knownBy: string[]): MemoryVisibility => ({
  level: v?.level ?? fallback,
  knownBy: [...new Set([...(v?.knownBy ?? []), ...knownBy])],
  publicTitle: v?.publicTitle ?? '',
});

export function executeMemoryCommand(raw: unknown, ctx: MemoryCommandContext, source: MemorySource): MemoryCommandResult {
  const parsed = memoryCommandSchema.safeParse(raw);
  if (!parsed.success) return fail('invalid', `Comando inválido: ${parsed.error.issues[0]?.path.join('.')} ${parsed.error.issues[0]?.message ?? ''}`.trim());
  const c = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_MEMORY_COMMANDS as readonly string[]).includes(c.type)) return fail('forbidden-for-ai', 'O mestre narrativo não pode executar este comando de memória.');
  const id = (prefix: string) => `${prefix}:${slug(c.operationId)}`;
  const src = { kind: (source === 'ai' ? 'narrative' : source === 'player' ? 'player' : source === 'engine' ? 'engine' : 'system') as 'narrative' | 'player' | 'engine' | 'system', ref: c.operationId };
  const pid = ctx.protagonistId;
  // Campos comuns: os opcionais podem estar ausentes (não depende de `tags` existir).
  const o = c as Partial<{ importance: (typeof IMPORTANCE_IDS)[number]; tags: string[]; entities: string[]; location: string; refs: EntryInput['refs'] }>;
  const base = { at: 'at' in c ? c.at : null, importance: o.importance, tags: o.tags, entities: o.entities, location: o.location, refs: o.refs, source: src };
  const nowIso = new Date().toISOString();
  const change = (target: ChangeInput['target'], targetId: string, field: string, before: string, after: string, reason: string, at: number | null): ChangeInput => ({
    id: `chg:${target}:${targetId}:${c.operationId}`.slice(0, 96), target, targetId, field, before: before.slice(0, 400), after: after.slice(0, 400), at, realAt: nowIso, reason, origin: source === 'player' ? 'player' : source === 'engine' ? 'engine' : 'system', operationId: c.operationId,
  });

  switch (c.type) {
    case 'record-memory': {
      if (source === 'ai' && c.truth === 'confirmed') return fail('ai-confirmed', 'A IA não pode registrar memórias como fatos confirmados.');
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('mem'), title: c.title, text: c.text, entities: [...(c.entities ?? []), c.ownerId], visibility: vOf(c.visibility, 'private', [c.ownerId]), data: { kind: 'memory', ownerId: c.ownerId, memoryKind: c.memoryKind, truth: c.truth, confidence: c.confidence, emotion: null, access: 'accessible', retention: (c.importance ?? 'common') === 'fundamental' ? 'permanent' : 'relevant', lastRecalledAt: null } }] };
    }
    case 'record-knowledge': {
      if (source === 'ai' && c.belief === 'confirmed') return fail('ai-confirmed', 'A IA não pode criar conhecimento confirmado.');
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('know'), title: c.title, visibility: vOf(c.visibility, 'private', [c.holderId]), refs: [...(c.refs ?? []), { ...c.subject, rel: 'about' }], data: { kind: 'knowledge', holderId: c.holderId, subject: c.subject, how: c.how, fromId: c.fromId, belief: c.belief } }] };
    }
    case 'record-fact':
      if (source !== 'engine' && source !== 'system') return fail('engine-only', 'Fatos do mundo só são registrados pelo motor (textos narrativos não alteram fatos).');
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('fact'), title: c.title, visibility: vOf(c.visibility, 'public', []), data: { kind: 'fact', entityId: c.entityId, property: c.property, value: c.value, validFrom: c.at, validTo: null, state: 'current', exclusive: c.exclusive } }] };
    case 'record-event':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('ev'), title: c.title, text: c.text, visibility: vOf(c.visibility, 'protagonist', [pid]), refs: [...(c.refs ?? []), ...(c.causes ?? []).map((x) => ({ kind: 'event' as const, id: x, rel: 'cause' as const }))], data: { kind: 'event', category: c.category, until: null, count: 1, milestone: c.milestone, rulesVersion: '' } }] };
    case 'record-decision':
      if (c.choiceId && !c.options.some((o) => o.id === c.choiceId)) return fail('unknown-choice', 'A escolha não está entre as opções registradas.');
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('dec'), title: c.title, text: c.result, importance: c.importance ?? 'important', entities: [...new Set([...(c.entities ?? []), ...c.participants])], visibility: vOf(c.visibility, 'protagonist', [pid]), data: { kind: 'decision', situation: c.situation, participants: c.participants, options: c.options, choiceId: c.choiceId, customAction: c.customAction, result: c.result, immediate: c.immediate, pendingConsequences: [], state: c.choiceId || c.customAction ? 'resolved' : 'pending' } }] };
    case 'record-consequence':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('cons'), title: c.title, text: c.text, visibility: vOf(c.visibility, c.knownToProtagonist ? 'protagonist' : 'admin', c.knownToProtagonist ? [pid] : []), refs: [...(c.refs ?? []), ...(c.decisionId ? [{ kind: 'decision' as const, id: c.decisionId, rel: 'cause' as const }] : [])], data: { kind: 'consequence', consequenceKind: c.consequenceKind, condition: c.condition, dueAt: c.dueAt, state: 'pending', knownToProtagonist: c.knownToProtagonist } }] };
    case 'resolve-consequence': {
      const e = ctx.existing;
      if (!e || e.data.kind !== 'consequence') return fail('not-found', 'Consequência não encontrada.');
      if (e.data.state !== 'pending') return fail('not-pending', 'A consequência já foi resolvida.');
      return { ok: true, create: [], update: { ...e, rev: e.rev + 1, data: { ...e.data, state: c.state } }, changes: [change('consequence', e.id, 'state', 'pending', c.state, c.note, c.at)] };
    }
    case 'record-promise': {
      // Promessas não podem ser inventadas no passado (§94): a data é o instante atual do mundo.
      if (source === 'ai') return fail('forbidden-for-ai', 'Promessas são registradas pelo jogador ou pelo motor.');
      if (c.at !== null && c.at > ctx.now) return fail('future', 'A promessa não pode estar no futuro.');
      if (c.deadline !== null && c.at !== null && c.deadline <= c.at) return fail('deadline', 'O prazo precisa ser posterior à promessa.');
      const knownBy = [c.authorId, c.recipientId, ...c.witnesses];
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('prom'), title: c.content.slice(0, 200), text: c.context, importance: c.importance ?? 'important', entities: [...new Set([...(c.entities ?? []), ...knownBy])], visibility: vOf(c.visibility, 'specific', knownBy), data: { kind: 'promise', authorId: c.authorId, recipientId: c.recipientId, content: c.content, context: c.context, conditions: c.conditions, deadline: c.deadline, state: 'active', witnesses: c.witnesses, resolution: null } }] };
    }
    case 'resolve-promise': {
      const e = ctx.existing;
      if (!e || e.data.kind !== 'promise') return fail('not-found', 'Promessa não encontrada.');
      const tr = { to: c.to, at: c.at, note: c.note, evidence: c.evidence, correction: c.correction };
      const chk = checkPromiseTransition(e as PromiseEntry, tr);
      if (!chk.ok) return fail(chk.code, chk.message);
      return { ok: true, create: [], update: applyPromiseTransition(e as PromiseEntry, tr, nowIso), changes: [change('promise', e.id, 'state', e.data.state, c.to, c.note, c.at)] };
    }
    case 'record-objective':
      if (source !== 'player' && source !== 'engine') return fail('player-only', 'Objetivos de vida pertencem ao jogador (o sistema não inventa ambições).');
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('obj'), title: c.title, text: c.text, visibility: vOf(c.visibility, 'protagonist', [c.ownerId]), data: { kind: 'objective', ownerId: c.ownerId, horizon: c.horizon, state: 'active', definedBy: source === 'engine' ? 'engine' : 'player' } }] };
    case 'set-objective-state': {
      const e = ctx.existing;
      if (!e || e.data.kind !== 'objective') return fail('not-found', 'Objetivo não encontrado.');
      if (e.data.state === c.state) return fail('unchanged', 'O objetivo já está neste estado.');
      return { ok: true, create: [], update: { ...e, rev: e.rev + 1, data: { ...e.data, state: c.state } }, changes: [change('objective', e.id, 'state', e.data.state, c.state, c.reason, c.at)] };
    }
    case 'create-note':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('note'), title: c.title, text: c.body.slice(0, 400), importance: c.importance ?? 'common', visibility: vOf(c.visibility, c.entryKind === 'player-note' ? 'private' : 'protagonist', c.entryKind === 'character-note' ? [pid] : []), data: { kind: 'journal', entryKind: c.entryKind, body: c.body, state: 'active', edits: 0 } }] };
    case 'edit-note': {
      const e = ctx.existing;
      if (!e || e.data.kind !== 'journal') return fail('not-found', 'Anotação não encontrada.');
      // Correções textuais só em anotações; relatórios e registros automáticos não são editáveis.
      if (e.data.entryKind !== 'player-note' && e.data.entryKind !== 'character-note') return fail('not-editable', 'Somente anotações podem ser editadas; registros do motor são históricos.');
      return { ok: true, create: [], update: { ...e, title: c.title, text: c.body.slice(0, 400), tags: c.tags, rev: e.rev + 1, data: { ...e.data, body: c.body, edits: e.data.edits + 1 } }, changes: [change('journal', e.id, 'text', e.title, c.title, c.reason || 'Correção textual', null)] };
    }
    case 'set-pinned': {
      const e = ctx.existing;
      if (!e) return fail('not-found', 'Registro não encontrado.');
      return { ok: true, create: [], update: { ...e, pinned: c.pinned, rev: e.rev + 1 }, changes: [] };
    }
    case 'set-memory-access': {
      const e = ctx.existing;
      if (!e || e.data.kind !== 'memory') return fail('not-found', 'Lembrança não encontrada.');
      // Esquecer muda o acesso subjetivo; o acontecimento objetivo continua no arquivo.
      return { ok: true, create: [], update: { ...e, rev: e.rev + 1, data: { ...e.data, access: c.access } }, changes: [change('memory', e.id, 'access', e.data.access, c.access, c.reason, c.at)] };
    }
    case 'record-person':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: `person:${slug(c.characterId)}`, title: c.knownName, entities: [...(c.entities ?? []), c.characterId], visibility: vOf(c.visibility, 'protagonist', [pid]), data: { kind: 'person', characterId: c.characterId, knownName: c.knownName, aliases: c.aliases, firstMetAt: c.at, lastMetAt: c.at, locations: c.location ? [c.location] : [], knownInfo: c.knownInfo } }] };
    case 'record-item':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('item'), title: c.title, visibility: vOf(c.visibility, 'protagonist', [pid]), data: { kind: 'item', origin: c.origin, ownerId: c.ownerId, transfers: [], destroyedAt: null, location: c.itemLocation } }] };
    case 'record-relationship-event':
      return { ok: true, update: null, changes: [], create: [{ ...base, id: id('rel'), title: c.title, text: c.text, entities: [...new Set([...(c.entities ?? []), c.aId, c.bId])], visibility: vOf(c.visibility, 'specific', [c.aId, c.bId]), data: { kind: 'relationship-event', aId: c.aId, bId: c.bId, eventKind: c.eventKind, validated: source === 'engine' || source === 'player' } }] };
    case 'propose-summary':
      // Proposta da IA: guardada como entrada narrativa NÃO confirmada (nunca substitui registros).
      return { ok: true, update: null, changes: [], create: [{ at: c.at, id: id('proposal'), title: c.title, text: c.text, importance: 'common', tags: ['proposta-de-resumo'], refs: c.refs, visibility: { level: 'admin', knownBy: [], publicTitle: '' }, source: src, data: { kind: 'journal', entryKind: 'narrative', body: c.text, state: 'archived', edits: 0 } }] };
  }
}
