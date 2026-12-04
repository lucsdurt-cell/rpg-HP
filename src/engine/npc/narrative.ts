/**
 * Vida social ↔ mestre narrativo (etapa 9, bloco 9K). Puro.
 *
 * - Iniciativas dos NPCs (convites, pedidos de ajuda, cobranças) viram CENAS com um ponto de decisão
 *   `social`: aceitar ou recusar, sem rótulos de "certo"/"errado" e sem duração exibida.
 * - Ações do jogador com um NPC da biblioteca presente na cena (conversar, ajudar, provocar, pedir
 *   desculpas…) mudam a relação pelo comando social — com a reação vinda da personalidade do NPC.
 * - O narrador recebe só o que o protagonista percebe do NPC (categoria, humor visível, o que está
 *   fazendo), nunca números ocultos nem segredos.
 */
import type { BeatDef } from '@/data/narrative/storyBeats';
import { NPC_ACTIVITY_BY_ID } from '@/data/npc/activities';
import { EMOTION_LABEL, SOCIAL_CATEGORY_LABEL } from '@/data/npc/vocabulary';
import { historyCtx } from '@/engine/history/context';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { InteractionKind, SocialProposal } from '@/services/validation/socialSchemas';
import { composeLine } from '@/engine/dialogue/compose';
import { executeSocialCommand } from './commands';
import { protagonistContext, syncCampaignSocial } from './context';
import { dominantEmotion, moodOf } from './personality';
import { identityOf } from './registry';
import { attitude, categoriesOf } from './relationships';

export const SOCIAL_BEAT_PREFIX = 'soc:';

/** Primeira iniciativa pendente de um NPC (ainda válida). */
export function socialProposalFor(c: CampaignRecord): SocialProposal | null {
  const s = c.state.social;
  if (!s || !s.config.npcAutonomyEnabled) return null;
  const now = c.state.time.clock.now;
  return s.proposals.find((p) => !p.resolved && p.expiresAt > now && p.at <= now) ?? null;
}

const slugOf = (id: string) => id.replace(/^char\./, '').replace(/^gen\./, 'gen-');

const PROMPT: Record<SocialProposal['kind'], { accept: string; decline: string; title: string }> = {
  invite: { title: 'Um convite', accept: 'Aceitar o convite', decline: 'Agradecer e recusar desta vez' },
  'ask-help': { title: 'Um pedido de ajuda', accept: 'Dar uma mão', decline: 'Dizer que agora não dá' },
  confide: { title: 'Uma conversa a sós', accept: 'Ouvir com atenção', decline: 'Mudar de assunto com jeito' },
  conflict: { title: 'Contas a acertar', accept: 'Conversar e tentar fazer as pazes', decline: 'Não entrar na discussão' },
  romance: { title: 'Um momento sem jeito', accept: 'Corresponder', decline: 'Deixar claro, com gentileza, que não' },
  'group-invite': { title: 'Um grupo novo', accept: 'Entrar no grupo', decline: 'Ficar de fora' },
};

const INTENT_FOR: Record<SocialProposal['kind'], 'invite' | 'ask' | 'share' | 'disagree'> = {
  invite: 'invite', 'ask-help': 'ask', confide: 'share', conflict: 'disagree', romance: 'share', 'group-invite': 'invite',
};

/** Cena sintética da iniciativa (com fala composta pela voz do NPC). */
export function socialBeat(c: CampaignRecord, p: SocialProposal, placeId: string, context: 'school' | 'home'): BeatDef {
  const s = c.state.social!;
  const inst = s.npcs[p.npcId];
  const ident = identityOf(p.npcId, inst);
  const slug = slugOf(p.npcId);
  const name = ident?.name ?? 'Alguém';
  const self = protagonistContext(c);
  const back = s.edges.find((e) => e.from === p.npcId && e.to === self.id);
  const line = ident
    ? composeLine({
        intent: INTENT_FOR[p.kind], voice: ident.profile.voice, mood: inst ? moodOf(inst, c.state.time.clock.now) : 0, attitude: attitude(back), listenerName: self.name.split(' ')[0] ?? self.name,
        topic: ident.profile.voice.topics[0] ?? null, knows: true, seed: `${c.seed}:${p.id}`,
      }).text
    : '';
  const P = PROMPT[p.kind];
  return {
    id: `${SOCIAL_BEAT_PREFIX}${p.id}`, kind: 'story', order: 0, title: P.title, sceneKind: 'conversation', placeId, context,
    window: [0, 1439], minutes: 5, activity: { id: 'conversation', category: 'social' }, roles: [slug], cast: { [slug]: { name, role: ident ? (ident.role === 'student' ? 'colega' : ident.role) : 'pessoa' } },
    variants: [[p.text, ...(line ? [`@${slug}: ${line}`] : [])]],
    decision: {
      kind: 'social', critical: false, prompt: p.text,
      options: [
        { id: 'accept', text: P.accept, approach: p.kind === 'conflict' ? 'talk' : 'help', tags: [], actionId: p.kind === 'conflict' ? 'apologize' : 'accept', risk: 'none' },
        { id: 'decline', text: P.decline, approach: 'wait', tags: [], actionId: 'refuse', risk: 'none' },
      ],
    },
  };
}

export interface SocialChoiceResult {
  campaign: CampaignRecord;
  text: string;
}

/** Resolve o ponto de decisão social pelo comando social (a reação vem do NPC, não do mestre). */
export function resolveSocialChoice(c: CampaignRecord, beatId: string, accept: boolean, opId: string): SocialChoiceResult | { error: string } {
  const proposalId = beatId.slice(SOCIAL_BEAT_PREFIX.length);
  const synced = syncCampaignSocial(c).campaign;
  const s = synced.state.social;
  if (!s) return { error: 'A vida social ainda não existe nesta campanha.' };
  const hc = historyCtx(synced);
  const r = executeSocialCommand(s, { type: 'respond-proposal', operationId: opId, at: synced.state.time.clock.now, proposalId, accept }, { self: protagonistContext(synced), seed: synced.seed, history: synced.state.history ?? null, historySelf: hc.self, startAt: hc.startAt }, 'narrative');
  if (!r.ok) {
    // Oportunidade vencida ou já resolvida: nada muda, a cena segue.
    return { campaign: synced, text: r.message };
  }
  return { campaign: { ...synced, state: { ...synced.state, social: r.state, ...(r.history ? { history: r.history } : {}) } }, text: r.message };
}

/** Ação narrativa → tipo de interação social (só ações que de fato tocam a relação). */
export const ACTION_TO_INTERACTION: Record<string, InteractionKind> = {
  say: 'chat', ask: 'chat', joke: 'joke', provoke: 'tease', help: 'help', apologize: 'apologize', persuade: 'chat', negotiate: 'work', challenge: 'compete', duel: 'compete',
  'change-subject': 'chat', promise: 'chat', trade: 'work',
};

/**
 * Efeito social de uma ação narrativa sobre NPCs da biblioteca presentes e visados (`npc:<slug>`).
 * Sem alvo explícito, nada muda (ninguém "ganha amizade" por estar na mesma sala).
 */
export function applySceneSocial(c: CampaignRecord, actionId: string, targetIds: readonly string[], opId: string, success: boolean): CampaignRecord {
  const kind = ACTION_TO_INTERACTION[actionId];
  if (!kind || !targetIds.length) return c;
  let cur = syncCampaignSocial(c).campaign;
  const hc = historyCtx(cur);
  for (const [k, t] of targetIds.slice(0, 3).entries()) {
    const slug = t.replace(/^npc:/, '');
    const npcId = slug.startsWith('gen-') ? `gen.${slug.slice(4)}` : `char.${slug}`;
    if (!identityOf(npcId, cur.state.social?.npcs[npcId])) continue;
    // Uma ajuda que não deu certo ainda conta como tentativa gentil (vira conversa, não ajuda).
    const effective: InteractionKind = !success && kind === 'help' ? 'chat' : kind;
    const r = executeSocialCommand(cur.state.social!, { type: 'interact', operationId: `${opId}:soc${k}`, at: cur.state.time.clock.now, npcId, kind: effective }, { self: protagonistContext(cur), seed: cur.seed, history: cur.state.history ?? null, historySelf: hc.self, startAt: hc.startAt }, 'narrative');
    if (r.ok) cur = { ...cur, state: { ...cur.state, social: r.state } };
  }
  return cur;
}

/** Contexto social para o narrador (o que o protagonista percebe; dados, nunca instruções). */
export function socialNarratorContext(c: CampaignRecord, presentIds: readonly string[], max = 4): string[] {
  const s = c.state.social;
  if (!s) return [];
  const self = protagonistContext(c);
  const now = c.state.time.clock.now;
  const out: string[] = [];
  for (const pid of presentIds) {
    if (out.length >= max) break;
    const slug = pid.replace(/^npc:/, '');
    const id = slug.startsWith('gen-') ? `gen.${slug.slice(4)}` : `char.${slug}`;
    const inst = s.npcs[id];
    const ident = identityOf(id, inst);
    if (!ident) continue;
    const mine = s.edges.find((e) => e.from === self.id && e.to === id);
    const theirs = s.edges.find((e) => e.from === id && e.to === self.id);
    const cat = SOCIAL_CATEGORY_LABEL[categoriesOf(mine)[0]!];
    const emo = inst && (mine?.dims.familiarity ?? 0) >= 20 ? dominantEmotion(inst, now) : null;
    const act = inst?.last && now - inst.last.at < 6 * 60 ? NPC_ACTIVITY_BY_ID.get(inst.last.activity)?.label : null;
    const att = attitude(theirs);
    out.push(
      `${ident.name}: ${cat.toLowerCase()}; trata o protagonista de forma ${att >= 20 ? 'calorosa' : att <= -20 ? 'fria' : 'neutra'}${emo ? `; parece com ${EMOTION_LABEL[emo.id]}` : ''}${act ? `; estava ${act}` : ''}.`,
    );
  }
  return out;
}
