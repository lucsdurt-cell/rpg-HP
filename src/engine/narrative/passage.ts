/**
 * Passagens (etapa 7.2 §7–§9, §37) — o mestre conta a história até o próximo ponto relevante.
 *
 *   ponto de partida → próximo acontecimento → (espera passada pelo motor temporal: tempo livre/sono)
 *   → cena do acontecimento → tempo do acontecimento pelo motor (`occupyWith` → `time-block`)
 *   → repetir até: ponto de decisão | decisão obrigatória do calendário | limite do ritmo | nada adiante.
 *
 * Nunca escolhe pelo jogador: com decisão pendente, a continuação é recusada. Tudo é puro; a
 * continuação inteira é UMA operação (`id`) gravada numa transação; reenvio = nada duplicado.
 * Capítulos longos terminam num ponto natural (nunca com decisão pendente) e viram memória.
 */
import { PassageRules, NarrativeWindows, NARRATIVE_RULES_VERSION } from '@/data/rules/narrativeRules';
import type { HouseId } from '@/data/narrative/storyBeats';
import { executeCommand } from '@/engine/mechanics/commands';
import { campaignContext, engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import type { EntryInput } from '@/engine/memory/records';
import { occupyWith, openRequiredDecision, runAdvance } from '@/engine/time/advance';
import { classDuring, schoolClassFor } from '@/engine/school/narrative';
import { syncCampaignSchool } from '@/engine/school/context';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { dayIndexOf, fromWorldMinute, minuteOfDay, weekdayOf } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ChapterBody } from '@/services/validation/memorySchemas';
import type { NarrativeState } from '@/services/validation/narrativeSchemas';
import { LORE_ENTITIES } from '@/data/lore';
import { canonCast } from '@/engine/lore/canon';
import { shapeBeatScene, nextBeat, type BeatPick } from './beats';
import { completeChapter } from './chapters';
import { openScene, rememberProcessed } from './state';
import { narrativeSubject } from './subject';
import { HistoryRules } from '@/data/rules/historyRules';
import { historicalBeat, markNarrated, newsBeat, newsEntry, nextNews, opportunityFor, syncCampaignHistory } from '@/engine/history/narrative';
import { syncCampaignSocial } from '@/engine/npc/context';
import { socialBeat, socialProposalFor } from '@/engine/npc/narrative';

/** Acontecimentos sintéticos da linha temporal (etapa 8): notícia e oportunidade histórica. */
const isHistoryBeat = (id: string) => id.startsWith('news:') || id.startsWith('hist:');

export type PassageStop = 'decision' | 'required-decision' | 'pause' | 'limit' | 'no-beat' | 'far';

export interface PassageInput {
  id: string;
  stateRevision: number;
  /** Máximo de acontecimentos nesta continuação (padrão: pelo ritmo nas preferências). */
  maxBeats?: number;
}

export type PassageResult =
  | { ok: true; campaign: CampaignRecord; entries: EntryInput[]; bodies: Omit<ChapterBody, 'campaignId'>[]; beats: string[]; stop: PassageStop; message: string }
  | { ok: false; code: string; message: string };

export { isContinueCommand } from './commandWords';

function withState(c: CampaignRecord, st: NarrativeState): CampaignRecord {
  return { ...c, state: { ...c.state, narrative: st } };
}

/** Passa a espera até o próximo acontecimento: tempo livre e, se cruzar a noite, sono. */
function waitUntil(c: CampaignRecord, at: number, opId: string): CampaignRecord {
  // Etapa 10: estudante matriculado espera VIVENDO as rotinas (aulas, planos de estudo, sono): o
  // intervalo entre cenas nunca vira "tempo livre" por cima de uma aula.
  if (at - c.state.time.clock.now >= 5 && classDuring(c, c.state.time.clock.now, at)) {
    const r = runAdvance(simFromCampaign(c), { operationId: opId, target: { kind: 'until', at }, policy: 'balanced', stopOn: [], keepRoutines: true, report: 'summary' });
    if (r.ok && r.sim.time.clock.now > c.state.time.clock.now) return applySim(c, r.sim.time, r.sim.char.mechanics);
  }
  let cur = c;
  for (let guard = 0; guard < 6; guard++) {
    const now = cur.state.time.clock.now;
    if (at - now < 5) break;
    const m = minuteOfDay(now);
    const asleep = m >= PassageRules.nightStart || m < PassageRules.nightEnd;
    let end: number;
    if (asleep) {
      const wake = m >= PassageRules.nightStart ? (dayIndexOf(now) + 1) * 1440 + PassageRules.nightEnd : dayIndexOf(now) * 1440 + PassageRules.nightEnd;
      end = Math.min(at, wake);
    } else end = Math.min(at, dayIndexOf(now) * 1440 + PassageRules.nightStart);
    const minutes = Math.max(5, end - now);
    const sim = occupyWith(simFromCampaign(cur), minutes, asleep ? 'sleep' : 'free-time', 'personal', asleep ? 'Sono' : 'Tempo livre');
    const next = applySim(cur, sim.time, sim.char.mechanics);
    if (next.state.time.clock.now <= now) break;
    cur = next;
  }
  return cur;
}

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
/** Título modesto de um capítulo semanal (a data real do mundo, nada inventado). */
export function weekTitle(at: number): string {
  const d = fromWorldMinute(at);
  return `A semana de ${d.day} de ${MONTHS[d.month - 1]}`;
}

/** Frase de transição honesta a partir do tempo realmente passado (nunca inventa horário). */
export function transitionLine(from: number, to: number): string | null {
  const gap = to - from;
  if (gap < 20) return null;
  if (dayIndexOf(to) > dayIndexOf(from)) return dayIndexOf(to) - dayIndexOf(from) === 1 ? 'Na manhã seguinte…' : 'Alguns dias depois…';
  if (gap >= 180) return 'Horas mais tarde…';
  return 'Mais tarde…';
}

/** Sorteio pelo motor (gerador persistido) para acontecimentos que podem ou não ocorrer no dia. */
function engineRoll(c: CampaignRecord, opId: string): { campaign: CampaignRecord; roll: number } | null {
  const r = executeCommand(engineCharacterFromCampaign(c), { type: 'narrative-resolve', operationId: opId, check: null, rolls: 1 }, campaignContext(c), 'engine');
  if (!r.ok) return null;
  return { campaign: { ...c, state: { ...c.state, mechanics: r.mechanics } }, roll: (r.result as { rolls: number[] }).rolls[0] ?? 1 };
}

const STOP_MESSAGE: Record<PassageStop, string> = {
  decision: 'A história chegou a um ponto de decisão.',
  'required-decision': 'Há uma decisão obrigatória na agenda; resolva-a antes de seguir.',
  pause: 'Uma pausa natural: o que você faz agora?',
  limit: 'A história avançou até aqui. Escreva "Próximo" para continuar.',
  'no-beat': 'Nada relevante adiante por enquanto. Aja livremente, mude de cena ou avance o tempo.',
  far: 'O próximo acontecimento está longe; use o avanço de tempo para chegar lá com as rotinas.',
};

/**
 * Continua a história a partir da cena atual. Nunca altera a campanha recebida.
 */
export function continuePassage(campaign: CampaignRecord, input: PassageInput): PassageResult {
  const st0 = campaign.state.narrative;
  if (!st0?.scene) return { ok: false, code: 'no-scene', message: 'A narrativa ainda não começou.' };
  if (st0.processed.includes(input.id)) return { ok: false, code: 'duplicate', message: 'Esta continuação já foi processada (nada foi repetido).' };
  if (st0.scene.pendingDecision) return { ok: false, code: 'decision-pending', message: `Há uma decisão pendente: ${st0.scene.pendingDecision.prompt} O mestre não decide por você — escolha uma opção ou escreva o que faz.` };
  const prefs = st0.prefs;
  const limit = Math.max(1, Math.min(12, input.maxBeats ?? (prefs.autoContinue ? PassageRules.beatsByPace[prefs.pace] : 1)));
  const rev = input.stateRevision + 1;

  let c = campaign;
  const entries: EntryInput[] = [];
  const bodies: Omit<ChapterBody, 'campaignId'>[] = [];
  const beats: string[] = [];
  const skipped = new Set<string>();
  let stop: PassageStop = 'limit';
  let newsShown = 0;

  for (let k = 0; beats.length < limit && k < limit * 4; k++) {
    let st = c.state.narrative as NarrativeState;
    const sim = simFromCampaign(c);
    const req = openRequiredDecision(sim.time);
    if (req) {
      stop = 'required-decision';
      break;
    }
    // Linha temporal (etapa 8): o mundo anda com o relógio; notícias entregues e oportunidades
    // históricas reais viram cenas antes do cotidiano (uma oportunidade por continuação).
    c = syncCampaignHistory(c).campaign;
    // Vida social (etapa 9): os NPCs vivem até o relógio; iniciativas deles podem virar cenas.
    c = syncCampaignSocial(c).campaign;
    // Vida escolar (etapa 10): matrícula, rotinas de aula e provas acompanham o relógio.
    c = syncCampaignSchool(c).campaign;
    st = c.state.narrative as NarrativeState;
    const subject = narrativeSubject(c);
    const now = c.state.time.clock.now;
    const here = st.scene?.placeId ?? '';
    const ctxKind = subject.inSchoolTerm ? 'school' : 'home';
    const regular: BeatPick | null = nextBeat(subject, st, now, skipped);
    // A história principal (chegada, Seleção…) vem antes: o mundo só entra entre acontecimentos do cotidiano.
    const quiet = !regular || regular.beat.kind === 'daily';
    const news = quiet && newsShown < HistoryRules.newsPerPassage ? nextNews(c.state.history) : null;
    const opp = quiet && !news ? opportunityFor(c) : null;
    const proposal = quiet && !news && !opp ? socialProposalFor(c) : null;
    const found: BeatPick | null = news
      ? { beat: newsBeat(news, here, ctxKind), at: now }
      : opp
        ? { beat: historicalBeat(opp, here, ctxKind), at: now }
        : proposal
          ? { beat: socialBeat(c, proposal, here, ctxKind), at: now }
          : regular;
    if (news) {
      c = markNarrated(c, news.id);
      entries.push(...newsEntry(c, news, now));
      newsShown += 1;
    }
    if (!found) {
      stop = 'no-beat';
      break;
    }
    if (found.at - now > PassageRules.maxWaitMinutes) {
      stop = 'far';
      break;
    }
    const b = found.beat;
    // Etapa 10: estudante matriculado sem aula da grade naquele meio-dia não tem "cena de aula" genérica.
    if (b.activity.id === 'class' && c.state.school?.student.status === 'enrolled' && c.state.school.years.some((y) => y.status === 'active' && !y.preCampaign) && !schoolClassFor(c, found.at, b.id.includes('afternoon') ? 1 : 0)) {
      skipped.add(b.id);
      const s1 = c.state.narrative as NarrativeState;
      c = withState(c, { ...s1, recentBeats: [...s1.recentBeats, { beatId: b.id, day: dayIndexOf(found.at) }].slice(-NarrativeWindows.recentBeats) });
      continue;
    }
    // Acontecimentos incertos: o motor sorteia se ocorrem hoje (resultado guardado como "visto hoje").
    if (b.chance !== undefined) {
      const r = engineRoll(c, `${input.id}:b${k}:chance`);
      if (!r) break;
      c = r.campaign;
      if (r.roll >= b.chance) {
        skipped.add(b.id);
        const s1 = c.state.narrative as NarrativeState;
        c = withState(c, { ...s1, recentBeats: [...s1.recentBeats, { beatId: b.id, day: dayIndexOf(found.at) }].slice(-NarrativeWindows.recentBeats) });
        continue;
      }
    }
    const before = c.state.time.clock.now;
    c = waitUntil(c, found.at, `${input.id}:k${k}:espera`);
    st = c.state.narrative as NarrativeState;

    // Capítulo novo num ponto natural (ou capítulo longo demais), nunca com decisão pendente.
    const longChapter = (st.chapter?.bodyLines.length ?? 0) >= PassageRules.chapterBreakLines;
    // Toda segunda-feira começa um capítulo novo (a semana é a unidade natural do cotidiano).
    const newWeek = PassageRules.weeklyChapters && weekdayOf(found.at) === 1 && !!st.chapter && dayIndexOf(st.chapter.startAt) < dayIndexOf(found.at) && b.kind === 'daily';
    let chapterTitle: string | undefined;
    if ((b.chapter || longChapter || newWeek) && st.chapter && (st.chapter.sceneCount > 0 || (st.scene?.interactions.length ?? 0) > 0 || beats.length > 0)) {
      const done = completeChapter(st, c.state.time.clock.now, c.protagonistId);
      if (!('error' in done)) {
        entries.push(done.entry);
        bodies.push(done.body);
        st = done.state;
        chapterTitle = b.chapter ?? (newWeek ? weekTitle(found.at) : st.pastChapters.at(-1) ? `${st.pastChapters.at(-1)?.title} (continuação)` : undefined);
      }
    }

    const sub2 = narrativeSubject(withState(c, st));
    // Etapa 10: a cena de aula usa a aula real da grade (disciplina, professor, fala do perfil).
    const lesson = b.activity.id === 'class' ? schoolClassFor(c, c.state.time.clock.now, b.id.includes('afternoon') ? 1 : 0) : null;
    const house = c.state.protagonist.education.assignedHouse as HouseId | null;
    const transition = beats.length > 0 || c.state.time.clock.now - before >= 20 ? transitionLine(before, c.state.time.clock.now) : null;
    st = openScene(st, sub2, {
      reason: 'next',
      stateRevision: rev,
      placeId: b.placeId,
      chapterTitle,
      shape: (draft) => shapeBeatScene(draft, b, {
        subject: sub2, prefs: st.prefs, house, transition, school: lesson,
        cast: { ...canonCast(LORE_ENTITIES, c, draft.startAt), ...(b.cast ?? {}), ...(lesson ? { professora: { name: lesson.teacherName, role: lesson.teacherRole } } : {}) },
      }),
    });
    const day = dayIndexOf(c.state.time.clock.now);
    st = {
      ...st,
      flags: [...new Set([...st.flags, ...(b.kind === 'story' && !isHistoryBeat(b.id) ? [`beat:${b.id}`] : []), ...(b.sets ?? [])])].slice(-NarrativeWindows.flags),
      recentBeats: b.kind === 'daily' ? [...st.recentBeats, { beatId: b.id, day }].slice(-NarrativeWindows.recentBeats) : st.recentBeats,
    };
    c = withState(c, st);
    beats.push(b.id);

    // O tempo do acontecimento (até o ponto de decisão, quando houver) passa pelo motor temporal.
    if (b.minutes > 0) {
      // Aula da grade: o tempo passa pelas ROTINAS (a aula da cena é a mesma registrada na frequência).
      const viaRoutines = lesson || classDuring(c, c.state.time.clock.now, c.state.time.clock.now + b.minutes) ? runAdvance(simFromCampaign(c), { operationId: `${input.id}:k${k}:aula`, target: { kind: 'until', at: c.state.time.clock.now + b.minutes }, policy: 'balanced', stopOn: [], keepRoutines: true, report: 'summary' }) : null;
      const s2 = viaRoutines?.ok ? viaRoutines.sim : occupyWith(simFromCampaign(c), b.minutes, b.activity.id, b.activity.category, b.title);
      c = applySim(c, s2.time, s2.char.mechanics);
      const s3 = c.state.narrative as NarrativeState;
      if (s3.scene) c = withState(c, { ...s3, scene: { ...s3.scene, refs: { stateRevision: rev, clockAt: c.state.time.clock.now } } });
    }
    if (b.decision && (b.decision.critical || prefs.stopOnDecision || b.decision.kind === 'sorting' || b.decision.kind === 'historical')) {
      stop = 'decision';
      break;
    }
    if (b.decision) {
      // Decisão comum com "parar em decisões" desligado: a cena fica aberta, sem pendência.
      const s4 = c.state.narrative as NarrativeState;
      if (s4.scene) c = withState(c, { ...s4, scene: { ...s4.scene, pendingDecision: null } });
    }
    if (b.stop) {
      stop = 'pause';
      break;
    }
  }

  let st = c.state.narrative as NarrativeState;
  if (beats.length === 0 && stop !== 'limit') {
    // Nada aconteceu: nenhum estado muda (nem a idempotência), para o jogador poder agir.
    return { ok: false, code: stop, message: STOP_MESSAGE[stop] };
  }
  st = rememberProcessed({ ...st, rulesVersion: NARRATIVE_RULES_VERSION }, input.id);
  c = { ...withState(c, st), updatedAt: new Date().toISOString() };
  return { ok: true, campaign: c, entries, bodies, beats, stop, message: STOP_MESSAGE[stop] };
}

/**
 * Depois de um turno, a história segue sozinha? (modo por capítulos, 7.2 §7). Só quando a ação
 * respondeu a um ponto de decisão ou foi uma ação concreta numa cena de acontecimento — nunca depois
 * de diálogo (a conversa continua), consultas, dúvidas, ações impossíveis ou mudança de lugar.
 */
export function shouldAutoContinue(before: NarrativeState, after: NarrativeState, it: { mode: string; intent: { mode: string }; outcomes: { grade: string; skipped: boolean }[] }): boolean {
  if (after.prefs.mode !== 'chapters' || !after.prefs.autoContinue) return false;
  if (!before.scene || !after.scene || after.scene.pendingDecision || after.scene.id !== before.scene.id) return false;
  if (it.mode === 'dialogue' || it.intent.mode === 'master') return false;
  const main = it.outcomes.find((o) => !o.skipped && o.grade !== 'meta');
  if (!main || ['clarification', 'impossible', 'blocked'].includes(main.grade)) return false;
  return !!before.scene.pendingDecision || before.scene.beatId !== '';
}
