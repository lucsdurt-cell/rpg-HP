/**
 * Comandos sociais (etapa 9). Única porta de mudança do estado social fora da sincronização com o
 * relógio. Puro, transacional e idempotente (`operationId`).
 *
 * - O protagonista é do jogador: o comando registra o que ELE fez; como o NPC reage depende só da
 *   personalidade, das relações e da memória do NPC (nunca de pedido do mestre).
 * - A IA só consulta (`AI_ALLOWED_SOCIAL_COMMANDS`): relações, emoções e conhecimento nunca mudam
 *   por texto gerado.
 * - Repetir a mesma ação não "farma" relação (rendimento decrescente e teto semanal).
 */
import { NpcRules } from '@/data/rules/npcRules';
import { executeHistoryCommand } from '@/engine/history/commands';
import { beliefOf, type SelfContext } from '@/engine/history/conditions';
import type { HistoryState } from '@/services/validation/historySchemas';
import {
  AI_ALLOWED_SOCIAL_COMMANDS, socialCommandSchema, socialStateSchema,
  type InteractionKind, type NpcInstance, type SocialCommand, type SocialCommandSource, type SocialState,
} from '@/services/validation/socialSchemas';
import { believe, makePromise, promiseEffect, remember } from './knowledge';
import { effectiveTraits, feel } from './personality';
import { initialAttrUnits } from './progression';
import { ageAt, aliveAt, identityOf } from './registry';
import { applyInteraction, attitude, categoriesOf, compatibility, EdgeIndex } from './relationships';
import { answerAskOut, canDate, romanceBlock, ROMANCE_BLOCK_LABEL } from './romance';
import { atSchool } from './schedule';
import type { ProtagonistContext } from './simulate';
import { npcSheet, peopleList } from './view';

export interface SocialCommandContext {
  self: ProtagonistContext;
  seed: string;
  history: HistoryState | null;
  historySelf: SelfContext | null;
  startAt: number;
}

export type SocialCommandResult =
  | { ok: true; state: SocialState; history: HistoryState | null; message: string; result?: unknown }
  | { ok: false; code: string; message: string };

const reject = (code: string, message: string): SocialCommandResult => ({ ok: false, code, message });

export function executeSocialCommand(state: SocialState, raw: unknown, ctx: SocialCommandContext, source: SocialCommandSource = 'player'): SocialCommandResult {
  const parsed = socialCommandSchema.safeParse(raw);
  if (!parsed.success) return reject('invalid-command', `Comando inválido: ${parsed.error.issues[0]?.message ?? 'formato desconhecido'}.`);
  const cmd = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_SOCIAL_COMMANDS as readonly string[]).includes(cmd.type)) {
    return reject('forbidden-for-ai', 'O mestre narrativo não altera relações nem sentimentos: eles vêm das ações e da simulação.');
  }
  if (cmd.type === 'query') return { ok: true, state, history: ctx.history, message: 'Consulta.', result: query(state, cmd, ctx) };
  if (state.processed.includes(cmd.operationId)) return reject('duplicate-operation', 'Esta operação já foi processada.');
  const s: SocialState = structuredClone(state);
  let out: SocialCommandResult;
  try {
    out = handle(s, cmd, ctx);
  } catch (e) {
    return reject('engine-error', `Falha interna da vida social: ${e instanceof Error ? e.message : 'erro desconhecido'}. Estado preservado.`);
  }
  if (!out.ok) return out;
  const next = { ...out.state, processed: [...out.state.processed, cmd.operationId].slice(-NpcRules.sim.maxProcessed) };
  const valid = socialStateSchema.safeParse(next);
  if (!valid.success) return reject('invalid-state', `O resultado violaria o esquema social (${valid.error.issues[0]?.path.join('.')}). Nada foi alterado.`);
  return { ...out, state: next };
}

function ensureInstance(s: SocialState, id: string, at: number): NpcInstance | null {
  const cur = s.npcs[id];
  if (cur) return cur;
  const ident = identityOf(id);
  if (!ident) return null;
  const inst: NpcInstance = {
    id, generated: null, level: 'intermediate', relevance: 40, drift: {}, emotions: [], needs: {}, goals: [], attrs: initialAttrUnits(ident, at), knowledge: [], memories: [], beliefs: [],
    secretsKnown: [], reputation: {}, last: null, hours: {}, pending: [], progressedUntil: at, lastProgressOp: '',
  };
  s.npcs[id] = inst;
  return inst;
}

function event(s: SocialState, at: number, kind: SocialState['events'][number]['kind'], actors: string[], text: string, importance = 40): void {
  s.events.push({ id: `sev-${++s.seq}`, at, kind, actors: actors.slice(0, 6), text: text.slice(0, 400), visibility: 'private', importance, knownBySelf: true });
  if (s.events.length > NpcRules.sim.maxEvents) s.events.splice(s.events.findIndex((x) => x.importance < 60) >= 0 ? s.events.findIndex((x) => x.importance < 60) : 0, 1);
}

const INTERACTION_TEXT: Record<InteractionKind, string> = {
  chat: 'conversou com', 'study-together': 'estudou com', play: 'se divertiu com', joke: 'fez uma piada para', help: 'ajudou', 'deep-talk': 'teve uma conversa séria com',
  compete: 'disputou com', argue: 'discutiu com', tease: 'provocou', work: 'trabalhou com', teach: 'ensinou algo a', apologize: 'pediu desculpas a',
};

function handle(s: SocialState, cmd: Exclude<SocialCommand, { type: 'query' }>, ctx: SocialCommandContext): SocialCommandResult {
  const idx = new EdgeIndex(s);
  const self = ctx.self.id;
  const ok = (message: string, history: HistoryState | null = ctx.history): SocialCommandResult => ({ ok: true, state: s, history, message });

  const target = (npcId: string) => {
    if (npcId === self) return { error: reject('self', 'Essa ação precisa de outra pessoa.') };
    const ident = identityOf(npcId, s.npcs[npcId]);
    if (!ident) return { error: reject('unknown-npc', 'Pessoa desconhecida.') };
    if (!aliveAt(ident, cmd.at, ctx.history)) return { error: reject('dead', `${ident.name} não está mais vivo. Ninguém volta.`) };
    // Disponibilidade real (§36): na escola só quem está na escola; fora dela, só família e vizinhos (cartas: etapas futuras).
    const family = idx.get(npcId, self)?.tags.includes('family');
    if (!family && atSchool(ident, cmd.at) !== ctx.self.atSchool) return { error: reject('unavailable', `${ident.name} não está por perto agora.`) };
    const inst = ensureInstance(s, npcId, cmd.at);
    if (!inst) return { error: reject('unknown-npc', 'Pessoa desconhecida.') };
    return { ident, inst };
  };

  switch (cmd.type) {
    case 'interact': {
      const t = target(cmd.npcId);
      if ('error' in t) return t.error!;
      const { ident, inst } = t;
      const traits = effectiveTraits(ident, inst, cmd.at);
      const view = idx.ensure(cmd.npcId, self, cmd.at);
      const mine = idx.ensure(self, cmd.npcId, cmd.at);
      if (!view || !mine) return reject('graph-full', 'Limite de relações atingido.');
      let kind: InteractionKind = cmd.kind;
      let note = '';
      if (kind === 'deep-talk' && (view.dims.familiarity ?? 0) < 25) {
        kind = 'chat';
        note = ' Ainda não há intimidade para uma conversa dessas: ficou num papo comum.';
      }
      if (kind === 'apologize') {
        const last = s.events.filter((e) => e.kind === 'reconciliation' && e.actors.includes(cmd.npcId) && cmd.at - e.at < NpcRules.apologyRepeatDays * 1440);
        if (last.length) return ok(`${ident.name} já ouviu esse pedido de desculpas. Repetir não repara nada.`);
        if ((view.dims.resentment ?? 0) <= 0) return ok(`${ident.name} não parece magoado com nada.`);
      }
      const compat = compatibility(traits, traits, ident.profile.interests, ident.profile.interests) * 0.5 + 0.25;
      const before = categoriesOf(view)[0];
      applyInteraction(view, { kind, at: cmd.at, perceiver: traits, compat, significant: kind === 'argue' });
      mine.dims.familiarity = Math.min(100, Math.round(((mine.dims.familiarity ?? 0) + 2) * 10) / 10);
      mine.lastContact = cmd.at;
      const after = categoriesOf(view)[0];
      if (kind === 'help') feel(inst, 'gratitude', 45, cmd.at, 'ajuda recebida');
      if (kind === 'argue' || kind === 'tease') feel(inst, 'irritation', kind === 'argue' ? 50 : 30 + traits.sensitivity / 5, cmd.at, 'provocação');
      if (kind === 'joke' && traits.humor > 50) feel(inst, 'joy', 30, cmd.at, 'uma piada');
      if (kind === 'help' || kind === 'argue' || kind === 'deep-talk' || kind === 'apologize') {
        remember(inst, { id: `mem-${++s.seq}`, at: cmd.at, kind: kind === 'help' ? 'help' : kind === 'argue' ? 'conflict' : 'interaction', about: [self], text: `${ctx.self.name} ${INTERACTION_TEXT[kind]} mim`, importance: kind === 'argue' ? 60 : 45, valence: kind === 'argue' ? -40 : 40 });
      }
      event(s, cmd.at, kind === 'apologize' ? 'reconciliation' : kind === 'argue' ? 'conflict' : 'interaction', [self, cmd.npcId], `${ctx.self.name} ${INTERACTION_TEXT[kind]} ${ident.name}.${cmd.note ? ` ${cmd.note}` : ''}`, kind === 'argue' ? 55 : 30);
      const change = before !== after ? ` ${ident.name} agora vê você de outro jeito.` : '';
      return ok(`${ident.name} reage a seu modo.${note}${change}`);
    }
    case 'tell': {
      const t = target(cmd.npcId);
      if ('error' in t) return t.error!;
      if (!ctx.history || !ctx.historySelf) return reject('no-history', 'A linha temporal ainda não existe nesta campanha.');
      const mine = beliefOf({ h: ctx.history, self: ctx.historySelf }, 'self', cmd.key);
      if (!mine || mine === 'false') return reject('nothing-to-tell', 'Você não sabe nada sobre isso para contar.');
      const r = executeHistoryCommand(ctx.history, { type: 'share', operationId: `soc-tell:${cmd.operationId}`.slice(0, 120), at: cmd.at, fromId: 'self', toIds: [cmd.npcId], key: cmd.key, via: 'conversa' }, { self: ctx.historySelf, seed: ctx.seed, startAt: ctx.startAt }, 'narrative');
      if (!r.ok) return reject(r.code, r.message);
      const view = idx.get(cmd.npcId, self);
      const trust = view?.dims.trust ?? 0;
      believe(t.inst, cmd.key, trust >= 50 ? 'belief' : trust >= 25 ? 'suspicion' : 'rumor', cmd.at, 'contado pelo protagonista', self);
      remember(t.inst, { id: `mem-${++s.seq}`, at: cmd.at, kind: 'event', about: [self], text: `${ctx.self.name} me contou algo importante`, importance: 65, valence: 0 });
      event(s, cmd.at, 'secret', [self, cmd.npcId], `${ctx.self.name} contou a ${t.ident.name} o que sabe.`, 55);
      return ok(`${t.ident.name} ouve. O que vai fazer com isso é decisão dele(a).`, r.state);
    }
    case 'promise': {
      const t = target(cmd.npcId);
      if ('error' in t) return t.error!;
      const p = makePromise(s, { from: self, to: cmd.npcId, text: cmd.text, importance: cmd.importance, madeAt: cmd.at, due: cmd.dueDays ? cmd.at + cmd.dueDays * 1440 : null });
      remember(t.inst, { id: `mem-${++s.seq}`, at: cmd.at, kind: 'promise', about: [self], text: `Promessa: ${cmd.text}`, importance: 60 + cmd.importance * 10, valence: 20 });
      event(s, cmd.at, 'promise', [self, cmd.npcId], `${ctx.self.name} prometeu a ${t.ident.name}: ${cmd.text}`, 50);
      return { ok: true, state: s, history: ctx.history, message: 'Promessa registrada. Ela não expira sozinha.', result: p.id };
    }
    case 'resolve-promise': {
      const p = s.promises.find((x) => x.id === cmd.promiseId);
      if (!p) return reject('unknown-promise', 'Promessa não encontrada.');
      if (p.state !== 'pending') return reject('already-resolved', 'Essa promessa já foi resolvida.');
      if (p.from !== self) return reject('not-yours', 'Só quem prometeu resolve a própria promessa.');
      if ((cmd.outcome === 'renegotiated' || cmd.outcome === 'unfeasible') && !cmd.justification.trim()) return reject('needs-justification', 'Explique o motivo.');
      const view = idx.ensure(p.to, self, cmd.at);
      if (!view) return reject('graph-full', 'Limite de relações atingido.');
      const fx = promiseEffect(view, p, cmd.outcome, cmd.justification.trim().length > 0);
      p.state = cmd.outcome;
      p.resolvedAt = cmd.at;
      p.justification = cmd.justification.slice(0, 200);
      const inst = s.npcs[p.to];
      if (inst) {
        feel(inst, cmd.outcome === 'kept' ? 'gratitude' : cmd.outcome === 'broken' ? 'disappointment' : 'frustration', cmd.outcome === 'kept' ? 40 : 30 + p.importance * 15, cmd.at, 'promessa');
        remember(inst, { id: `mem-${++s.seq}`, at: cmd.at, kind: 'promise', about: [self], text: `Promessa ${cmd.outcome === 'kept' ? 'cumprida' : cmd.outcome === 'broken' ? 'quebrada' : 'renegociada'}: ${p.text}`, importance: 70, valence: cmd.outcome === 'kept' ? 50 : -50 });
      }
      event(s, cmd.at, 'promise', [self, p.to], `Promessa ${cmd.outcome === 'kept' ? 'cumprida' : cmd.outcome === 'broken' ? 'quebrada' : cmd.outcome === 'renegotiated' ? 'renegociada' : 'declarada inviável'}: ${p.text}`, 60);
      return ok(fx.trust >= 0 ? 'A confiança agradece.' : 'Isso deixa marca na confiança.');
    }
    case 'ask-out': {
      const t = target(cmd.npcId);
      if ('error' in t) return t.error!;
      const view = idx.get(cmd.npcId, self);
      const mine = idx.get(self, cmd.npcId);
      const block = romanceBlock(
        { age: ctx.self.age, role: 'student', availability: 'open' },
        { age: ageAt(t.ident, cmd.at), role: t.ident.role, availability: t.ident.profile.romance },
        mine?.tags ?? [], view?.tags ?? [], s.config.romanceEnabled,
      );
      if (block) return reject(`romance-${block}`, ROMANCE_BLOCK_LABEL[block]);
      if (!canDate({ age: ctx.self.age, role: 'student', availability: 'open' }, { age: ageAt(t.ident, cmd.at), role: t.ident.role, availability: t.ident.profile.romance })) {
        return reject('romance-too-young-to-date', 'Ainda é cedo para namoro: no máximo uma paixão de longe, sem cobrança.');
      }
      const answer = answerAskOut(view);
      if (answer === 'accept' && view && mine) {
        view.tags = [...new Set([...view.tags, 'partner' as const])].slice(0, 8);
        mine.tags = [...new Set([...mine.tags, 'partner' as const])].slice(0, 8);
        feel(t.inst, 'joy', 60, cmd.at, 'um pedido aceito');
        remember(t.inst, { id: `mem-${++s.seq}`, at: cmd.at, kind: 'romance', about: [self], text: 'Começamos a namorar', importance: 80, valence: 70 });
        event(s, cmd.at, 'romance', [self, cmd.npcId], `${t.ident.name} aceitou o convite de ${ctx.self.name}.`, 75);
        return ok(`${t.ident.name} aceita, com um sorriso meio sem jeito.`);
      }
      event(s, cmd.at, 'romance', [self, cmd.npcId], `${ctx.self.name} convidou ${t.ident.name}, que ${answer === 'not-now' ? 'pediu um tempo' : 'recusou com gentileza'}.`, 50);
      return ok(answer === 'not-now' ? `${t.ident.name} fica vermelho(a) e diz que precisa pensar.` : `${t.ident.name} agradece, mas não sente o mesmo. Nada a forçar.`);
    }
    case 'respond-proposal': {
      const p = s.proposals.find((x) => x.id === cmd.proposalId);
      if (!p || p.resolved) return reject('unknown-proposal', 'Esse convite não está mais de pé.');
      if (cmd.at > p.expiresAt) return reject('expired', 'A oportunidade passou.');
      p.resolved = true;
      const t = target(p.npcId);
      if ('error' in t) return t.error!;
      const view = idx.ensure(p.npcId, self, cmd.at);
      if (!view) return reject('graph-full', 'Limite de relações atingido.');
      const traits = effectiveTraits(t.ident, t.inst, cmd.at);
      if (cmd.accept) {
        const kind: InteractionKind = p.kind === 'ask-help' ? 'help' : p.kind === 'conflict' ? 'apologize' : p.kind === 'confide' ? 'deep-talk' : 'study-together';
        applyInteraction(view, { kind, at: cmd.at, perceiver: traits, compat: 0.6, significant: false });
        if (kind === 'help') feel(t.inst, 'gratitude', 50, cmd.at, 'ajuda recebida');
        event(s, cmd.at, kind === 'apologize' ? 'reconciliation' : 'interaction', [self, p.npcId], `${ctx.self.name} aceitou: ${p.text}`, 40);
        return ok(`${t.ident.name} parece contente com a resposta.`);
      }
      // Recusar não é falta grave: só uma pequena decepção, proporcional ao afeto.
      if ((view.dims.affection ?? 0) > 40) feel(t.inst, 'disappointment', 20, cmd.at, 'um convite recusado');
      event(s, cmd.at, 'interaction', [self, p.npcId], `${ctx.self.name} recusou: ${p.text}`, 20);
      return ok(`${t.ident.name} entende. Fica para outra vez.`);
    }
    case 'form-group': {
      const agreed: string[] = [];
      for (const m of cmd.members) {
        const view = idx.get(m, self);
        if (attitude(view) >= 20) agreed.push(m);
      }
      if (!agreed.length) return reject('nobody-agreed', 'Ninguém topou: ainda falta convivência.');
      const id = `grp-c${++s.seq}`;
      s.groups[id] = {
        id, name: cmd.name, purpose: cmd.purpose, kind: 'friends', members: [self, ...agreed].map((m, i) => ({ id: m, role: i === 0 ? 'iniciativa' : 'membro', since: cmd.at })), cohesion: 45, status: 'active',
        goal: null, progress: 0, formedAt: cmd.at, dissolvedAt: null, origin: 'campaign', visibility: 'public',
      };
      event(s, cmd.at, 'group', [self, ...agreed].slice(0, 6), `Novo grupo: ${cmd.name}.`, 50);
      const refused = cmd.members.length - agreed.length;
      return ok(refused ? `Grupo criado. ${refused} pessoa(s) preferiram não entrar.` : 'Grupo criado.');
    }
    case 'leave-group': {
      const g = s.groups[cmd.groupId];
      if (!g || !g.members.some((m) => m.id === self)) return reject('not-member', 'Você não faz parte desse grupo.');
      g.members = g.members.filter((m) => m.id !== self);
      event(s, cmd.at, 'group', [self], `${ctx.self.name} saiu do grupo ${g.name}.`, 40);
      return ok('Você saiu do grupo.');
    }
    case 'set-config': {
      s.config = { ...s.config, ...cmd.patch, ageAppropriateRelationships: true };
      return ok('Configuração atualizada.');
    }
  }
}

function query(s: SocialState, cmd: Extract<SocialCommand, { type: 'query' }>, ctx: SocialCommandContext): unknown {
  const now = s.evaluatedUntil;
  switch (cmd.topic) {
    case 'npc':
      return cmd.npcId ? npcSheet(s, cmd.npcId, ctx.self, now, ctx.history) : null;
    case 'relations':
      return peopleList(s, ctx.self, now, ctx.history).slice(0, 30);
    case 'groups':
      return Object.values(s.groups).filter((g) => g.visibility === 'public' && g.members.some((m) => m.id === ctx.self.id)).map((g) => ({ name: g.name, purpose: g.purpose }));
    case 'promises':
      return s.promises.filter((p) => p.from === ctx.self.id || p.to === ctx.self.id).map((p) => ({ text: p.text, state: p.state }));
  }
}
