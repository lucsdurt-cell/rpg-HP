/**
 * Comandos da linha temporal (etapa 8). Única porta de mudança do estado histórico fora da
 * sincronização com o relógio. Puro, transacional e idempotente (`operationId`).
 *
 * - O resultado de intervenções com teste vem do MOTOR (`narrative-resolve`), nunca do jogador nem
 *   da IA: o comando só aceita `result` de origem `engine`, `narrative` ou `test`.
 * - A IA só cria acontecimentos originais pequenos (§90), sem mortos, sem tocar no cânone.
 * - Nada ressuscita, nada destruído volta, e nenhuma correção apaga o registro original (§85).
 * - Mudanças de modo e alterações iniciais só antes de qualquer acontecimento vivido na campanha.
 */
import { NPC_HISTORY_ACTION_BY_ID } from '@/data/history/npcActions';
import { HistoryRules } from '@/data/rules/historyRules';
import { CHECK_PROFILES } from '@/data/rules/narrativeRules';
import { INITIAL_ALTERATIONS } from '@/data/history/interventions';
import type { Effect, Scale } from '@/types/history';
import { SCALES } from '@/types/history';
import {
  AI_ALLOWED_HISTORY_COMMANDS, historyCommandSchema, historyStateSchema,
  type HistoryCommand, type HistoryCommandSource, type HistoryConfig, type HistoryState,
} from '@/services/validation/historySchemas';
import { beliefOf, evaluate, isAlive, type SelfContext } from './conditions';
import { addDivergence, addRecord, applyEffects, initHistory, learnKnowledge, workOn, type SyncReport } from './core';
import { ARTIFACT_BY_ID, INTERVENTION_BY_ID, TRACKED_IDS, personName } from './registry';

export interface HistoryCommandContext {
  self: SelfContext;
  seed: string;
  /** Início da campanha (para reinicializar antes de qualquer acontecimento vivido). */
  startAt: number;
}

export type HistoryCommandResult =
  | { ok: true; state: HistoryState; message: string; report: SyncReport; recordId: string | null }
  | { ok: false; code: string; message: string };

const reject = (code: string, message: string): HistoryCommandResult => ({ ok: false, code, message });

/** Houve algo vivido na campanha (registro não pré-campanha, intervenção, correção)? */
export function campaignHistoryStarted(h: HistoryState): boolean {
  return Object.keys(h.interventions).length > 0 || h.records.some((r) => !r.preCampaign);
}

/** Intervenção disponível agora (condições do PROTAGONISTA e intervalo de nova tentativa). */
export function interventionAvailable(h: HistoryState, id: string, at: number, self: SelfContext): { ok: boolean; reason: string } {
  const def = INTERVENTION_BY_ID.get(id);
  if (!def) return { ok: false, reason: 'Intervenção desconhecida.' };
  if (h.config.mode === 'strict') return { ok: false, reason: 'No modo cânone rígido a história não aceita intervenções.' };
  const last = h.interventions[id];
  if (last !== undefined) {
    if (def.retryDays === null) return { ok: false, reason: 'Já tentado; não há segunda chance.' };
    if (at < last + def.retryDays * 1440) return { ok: false, reason: 'Tentado há pouco tempo.' };
  }
  const r = evaluate(def.requires, { h, at, self });
  return r.ok ? { ok: true, reason: '' } : { ok: false, reason: 'As condições não valem agora.' };
}

export function executeHistoryCommand(state: HistoryState, raw: unknown, ctx: HistoryCommandContext, source: HistoryCommandSource = 'player'): HistoryCommandResult {
  const parsed = historyCommandSchema.safeParse(raw);
  if (!parsed.success) return reject('invalid-command', `Comando inválido: ${parsed.error.issues[0]?.message ?? 'formato desconhecido'}.`);
  const cmd = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_HISTORY_COMMANDS as readonly string[]).includes(cmd.type)) {
    return reject('forbidden-for-ai', 'O mestre narrativo não altera a história diretamente: só o motor valida mudanças.');
  }
  if (state.processed.includes(cmd.operationId)) return reject('duplicate-operation', 'Esta operação já foi processada.');
  let out: HistoryCommandResult;
  try {
    out = handle(state, cmd, ctx, source);
  } catch (e) {
    return reject('engine-error', `Falha interna da linha temporal: ${e instanceof Error ? e.message : 'erro desconhecido'}. Estado preservado.`);
  }
  if (!out.ok) return out;
  const next = { ...out.state, processed: [...out.state.processed, cmd.operationId].slice(-HistoryRules.maxProcessed) };
  const valid = historyStateSchema.safeParse(next);
  if (!valid.success) return reject('invalid-state', `O resultado violaria o esquema da história (${valid.error.issues[0]?.path.join('.')}). Nada foi alterado.`);
  return { ...out, state: next };
}

const ENGINE_SOURCES: readonly HistoryCommandSource[] = ['engine', 'narrative', 'test'];

function handle(state: HistoryState, cmd: HistoryCommand, ctx: HistoryCommandContext, source: HistoryCommandSource): HistoryCommandResult {
  const w = workOn(state, ctx.self, ctx.seed);
  const h = w.h;
  if (cmd.at < h.initializedAt && cmd.type !== 'set-config' && cmd.type !== 'initial-alterations') {
    return reject('before-campaign', 'Nada pode mudar antes do início da campanha (use as alterações iniciais).');
  }
  const done = (message: string, recordId: string | null): HistoryCommandResult => ({ ok: true, state: h, message, report: w.report, recordId });

  switch (cmd.type) {
    case 'intervene': {
      const def = INTERVENTION_BY_ID.get(cmd.interventionId);
      if (!def) return reject('unknown-intervention', 'Intervenção desconhecida.');
      const avail = interventionAvailable(h, def.id, cmd.at, ctx.self);
      if (!avail.ok) return reject('unavailable', avail.reason);
      let success = true;
      if (def.check) {
        if (!CHECK_PROFILES[def.check.profile]) return reject('invalid-definition', 'Perfil de teste inexistente.');
        if (!ENGINE_SOURCES.includes(source)) return reject('needs-engine', 'O resultado do teste é do motor, não de quem pede.');
        if (cmd.result === undefined) return reject('needs-check', 'Esta intervenção exige um teste resolvido pelo motor.');
        success = cmd.result === 'success';
      }
      const branch = success ? def.success : def.failure;
      h.interventions[def.id] = cmd.at;
      const rec = addRecord(w, {
        at: cmd.at, kind: 'intervention', eventId: def.eventIds[0] ?? null, title: def.label, text: branch.text || (success ? 'Feito.' : 'Não deu certo.'),
        scale: branch.scale, visibility: 'local', causes: [], subjects: def.eventIds.slice(0, 16), known: true, origin: source === 'test' ? 'test' : source === 'player' ? 'player' : 'narrative', precision: 'day', preCampaign: false, operationId: cmd.operationId,
      });
      const notes = applyEffects(w, branch.effects as Effect[], cmd.at, rec.id, 'local');
      return done([success ? 'Deu certo.' : 'Não deu certo.', ...notes].join(' '), rec.id);
    }
    case 'npc-action': {
      if (!ENGINE_SOURCES.includes(source)) return reject('needs-engine', 'Ações autônomas de NPCs só vêm da simulação social validada pelo motor.');
      const def = NPC_HISTORY_ACTION_BY_ID.get(cmd.actionId);
      if (!def) return reject('unknown-action', 'Ação de NPC desconhecida.');
      const mark = `npc:${def.id}`;
      if (h.interventions[mark] !== undefined) return reject('already-attempted', 'Essa pessoa já tentou isso.');
      if (!isAlive(h, def.actor, cmd.at)) return reject('actor-dead', `${personName(def.actor)} não está vivo.`);
      for (const p of def.alive) if (!isAlive(h, p, cmd.at)) return reject('dead-participant', `${personName(p)} não está vivo.`);
      const b = beliefOf({ h, self: ctx.self }, def.actor, def.knows.key);
      if (!b || HistoryRules.beliefRank[b] < HistoryRules.beliefRank[def.knows.min]) return reject('does-not-know', 'Quem agiria não sabe o bastante sobre isso.');
      const branch = cmd.result === 'success' ? def.success : def.failure;
      h.interventions[mark] = cmd.at;
      const rec = addRecord(w, {
        at: cmd.at, kind: 'intervention', eventId: null, title: def.label, text: branch.text, scale: 'interpersonal', visibility: 'local', causes: [], subjects: [def.actor, ...def.alive].slice(0, 16),
        known: false, origin: source === 'test' ? 'test' : 'engine', precision: 'day', preCampaign: false, operationId: cmd.operationId,
      });
      const notes = applyEffects(w, branch.effects as Effect[], cmd.at, rec.id, 'local');
      return done([cmd.result === 'success' ? 'Deu certo.' : 'Não deu certo.', ...notes].join(' '), rec.id);
    }
    case 'learn': {
      if (!ENGINE_SOURCES.includes(source)) return reject('needs-engine', 'Conhecimento só muda por acontecimentos, notícias ou cenas validadas.');
      const rec = addRecord(w, { at: cmd.at, kind: 'knowledge', eventId: null, title: 'Descoberta', text: `${cmd.holderId} passou a ter "${cmd.belief}" sobre ${cmd.key}.`, scale: 'individual', visibility: 'secret', causes: [], subjects: [cmd.holderId], known: cmd.holderId === ctx.self.id || cmd.holderId === 'self', origin: originOf(source), precision: 'day', preCampaign: false, operationId: cmd.operationId });
      learnKnowledge(w, cmd.holderId === 'self' ? ctx.self.id : cmd.holderId, cmd.key, cmd.belief, cmd.at, cmd.via, rec.id);
      return done('Conhecimento registrado.', rec.id);
    }
    case 'share': {
      const from = beliefOf({ h, self: ctx.self }, cmd.fromId, cmd.key);
      if (!from || from === 'false') return reject('nothing-to-share', 'Quem conta não sabe nada sobre isso.');
      const belief = HistoryRules.shareBelief[from];
      const rec = addRecord(w, { at: cmd.at, kind: 'knowledge', eventId: null, title: 'Informação compartilhada', text: `Uma informação foi contada a ${cmd.toIds.length} pessoa(s).`, scale: cmd.toIds.length > 3 ? 'local' : 'interpersonal', visibility: 'secret', causes: [], subjects: [cmd.fromId, ...cmd.toIds].slice(0, 16), known: true, origin: originOf(source), precision: 'day', preCampaign: false, operationId: cmd.operationId });
      for (const to of cmd.toIds) {
        const id = to === 'self' ? ctx.self.id : to;
        if (TRACKED_IDS.has(id) && !isAlive(h, id, cmd.at)) continue;
        learnKnowledge(w, id, cmd.key, belief, cmd.at, cmd.via, rec.id);
      }
      return done(`Contado como ${belief}.`, rec.id);
    }
    case 'person-death': {
      if (!ENGINE_SOURCES.includes(source)) return reject('needs-engine', 'Mortes só acontecem por consequências validadas pelo motor.');
      if (!TRACKED_IDS.has(cmd.who)) return reject('untracked', 'Pessoa não acompanhada pela linha temporal.');
      if (!isAlive(h, cmd.who, cmd.at)) return reject('already-dead', `${personName(cmd.who)} não está vivo neste momento.`);
      const rec = addRecord(w, { at: cmd.at, kind: 'death', eventId: null, title: `Morte de ${personName(cmd.who)}`, text: cmd.cause, scale: 'local', visibility: 'local', causes: [], subjects: [cmd.who], known: false, origin: originOf(source), precision: 'day', preCampaign: false, operationId: cmd.operationId });
      applyEffects(w, [{ e: 'person', who: cmd.who, alive: false, cause: cmd.cause }], cmd.at, rec.id, 'local');
      return done(`${personName(cmd.who)} morreu.`, rec.id);
    }
    case 'artifact': {
      if (!ENGINE_SOURCES.includes(source)) return reject('needs-engine', 'Objetos históricos só mudam por ações validadas pelo motor.');
      const def = ARTIFACT_BY_ID.get(cmd.id);
      const cur = h.artifacts[cmd.id];
      if (!def || !cur) return reject('unknown-artifact', 'Objeto desconhecido.');
      if (cur.state === 'destroyed') return reject('destroyed', `${def.publicName} já foi destruído e não volta.`);
      let effect: Effect;
      if (cmd.change === 'destroy') {
        if (!cmd.means || !def.destroyMeans.includes(cmd.means)) return reject('invalid-means', `Esse meio não destrói ${def.publicName}.`);
        effect = { e: 'artifact', id: cmd.id, state: 'destroyed', means: cmd.means };
      } else if (cmd.change === 'transfer') {
        if (!cmd.to) return reject('missing-target', 'Para quem vai o objeto?');
        effect = { e: 'artifact', id: cmd.id, owner: cmd.to, location: cmd.to };
      } else effect = { e: 'artifact', id: cmd.id, state: cmd.change === 'hide' ? 'hidden' : 'lost' };
      const rec = addRecord(w, { at: cmd.at, kind: 'artifact', eventId: null, title: `${def.name}: ${cmd.change === 'destroy' ? 'destruído' : cmd.change === 'transfer' ? 'mudou de mãos' : cmd.change === 'hide' ? 'escondido' : 'perdido'}`, text: '', scale: def.unique ? 'national' : 'local', visibility: 'secret', causes: [], subjects: [cmd.id], known: true, origin: originOf(source), precision: 'day', preCampaign: false, operationId: cmd.operationId });
      applyEffects(w, [effect], cmd.at, rec.id, 'secret');
      if (cmd.change === 'destroy') addDivergence(w, { at: cmd.at, kind: 'artifact', subject: cmd.id, canon: 'Destruído em outra data e por outros meios nos livros.', campaign: `${def.publicName} destruído.`, recordId: rec.id, visibility: 'secret' });
      return done('Objeto atualizado.', rec.id);
    }
    case 'set-config': {
      const patch = cmd.patch;
      const structural = (patch.mode !== undefined && patch.mode !== h.config.mode) || (patch.priorKnowledge !== undefined && patch.priorKnowledge !== h.config.priorKnowledge);
      const config: HistoryConfig = { ...h.config, ...patch };
      if (structural) {
        if (campaignHistoryStarted(state)) return reject('campaign-started', 'O modo e o conhecimento prévio só mudam antes de qualquer acontecimento vivido na campanha.');
        const re = initHistory({ now: ctx.startAt, seed: ctx.seed, startAt: ctx.startAt, self: ctx.self, config }, state.initialAlterations);
        return { ok: true, state: { ...re.state, processed: state.processed }, message: 'Linha temporal reiniciada com a nova configuração.', report: w.report, recordId: null };
      }
      h.config = config;
      return done('Configuração atualizada.', null);
    }
    case 'initial-alterations': {
      if (campaignHistoryStarted(state)) return reject('campaign-started', 'Alterações iniciais só antes de qualquer acontecimento vivido na campanha.');
      if (h.config.mode === 'strict') return reject('strict-mode', 'O modo cânone rígido não aceita alterações iniciais.');
      for (const id of cmd.ids) if (!INITIAL_ALTERATIONS.some((a) => a.id === id)) return reject('unknown-alteration', `Alteração desconhecida: ${id}.`);
      const re = initHistory({ now: ctx.startAt, seed: ctx.seed, startAt: ctx.startAt, self: ctx.self, config: h.config }, cmd.ids);
      if (re.issues.length) return reject('invalid-alterations', re.issues.join(' '));
      return { ok: true, state: { ...re.state, processed: state.processed }, message: 'Alterações iniciais aplicadas.', report: w.report, recordId: null };
    }
    case 'correction': {
      const target = h.records.find((r) => r.id === cmd.recordId);
      if (!target) return reject('unknown-record', 'Registro não encontrado.');
      if (target.preCampaign && target.kind !== 'original') return reject('canon-record', 'Registros de referência do cânone não se corrigem: são o ponto de partida.');
      const rec = addRecord(w, { at: cmd.at, kind: 'correction', eventId: target.eventId, title: `Correção: ${target.title}`, text: `${cmd.text}\nMotivo: ${cmd.reason}`, scale: target.scale, visibility: target.visibility, causes: [target.id], subjects: target.subjects, known: target.known, origin: 'correction', precision: target.precision, preCampaign: false, operationId: cmd.operationId, corrects: target.id });
      return done('Correção registrada (o registro original continua preservado).', rec.id);
    }
    case 'original-event': {
      const cap = HistoryRules.originalScaleCap[source];
      if (SCALES.indexOf(cmd.scale) > SCALES.indexOf(cap as Scale)) return reject('scale-too-large', 'Esse acontecimento é grande demais para esta origem; precisa nascer de causas validadas.');
      if (cmd.at > h.evaluatedUntil) return reject('future', 'Acontecimentos futuros vão para a agenda, não para a história.');
      for (const p of cmd.participants) if (TRACKED_IDS.has(p) && !isAlive(h, p, cmd.at)) return reject('dead-participant', `${personName(p)} não pode participar: não está vivo.`);
      for (const c of cmd.causes) if (!h.records.some((r) => r.id === c)) return reject('unknown-cause', 'Causa inexistente.');
      const rec = addRecord(w, { at: cmd.at, kind: 'original', eventId: null, title: cmd.title, text: cmd.text, scale: cmd.scale, visibility: cmd.visibility, causes: cmd.causes, subjects: cmd.participants, known: cmd.known, origin: originOf(source), precision: 'day', preCampaign: false, operationId: cmd.operationId });
      addDivergence(w, { at: cmd.at, kind: 'original', subject: rec.id, canon: 'Não acontece nos livros.', campaign: cmd.title, recordId: rec.id, visibility: cmd.visibility });
      return done('Acontecimento original registrado.', rec.id);
    }
  }
}

function originOf(source: HistoryCommandSource): 'engine' | 'player' | 'narrative' | 'ai' | 'test' {
  return source;
}
