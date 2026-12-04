/**
 * Seleção de acontecimentos (etapa 7.2). Puro e determinístico.
 *
 * Dado o estado narrativo e o relógio do mundo, encontra o próximo acontecimento possível: primeiro
 * os de história (em ordem, uma vez só), depois o cotidiano (o que começa mais cedo, no máximo uma vez
 * por dia). Nada aqui passa o tempo nem sorteia: o motor de passagens faz isso pelos motores próprios.
 */
import { ARRIVAL_SCENARIOS, BEAT_ROLES, HOUSE_LABEL, STORY_BEATS, subjectFor, type BeatDef, type HouseId } from '@/data/narrative/storyBeats';
import { findPlace } from '@/data/narrative/places';
import { dayIndexOf, minuteOfDay, weekdayOfDayNumber } from '@/engine/time/calendar';
import type { DialogueBlock, NarrativePrefs, NarrativeScene, NarrativeState, SceneChoice, ScenePerson } from '@/services/validation/narrativeSchemas';
import { generateChoices } from './choiceGenerator';
import type { NarrativeSubject } from './subject';
import { pick, voice, type Voice } from './text';

const DAY = 1440;

export interface BeatPick {
  beat: BeatDef;
  /** Instante (minuto do mundo) em que o acontecimento começa (≥ agora). */
  at: number;
}

export function beatContext(s: NarrativeSubject): 'school' | 'home' | null {
  if (s.inSchoolTerm) return 'school';
  if (s.livesWithFamily) return 'home';
  return null;
}

function flagsOk(b: BeatDef, flags: Set<string>): boolean {
  return (b.requires ?? []).every((f) => flags.has(f)) && !(b.forbids ?? []).some((f) => flags.has(f));
}

/** Primeiro instante ≥ `now` em que o acontecimento pode começar, olhando até `horizonDays` dias. */
export function nextStart(b: BeatDef, now: number, horizonDays = 8): number | null {
  const d0 = dayIndexOf(now);
  const m = minuteOfDay(now);
  for (let k = 0; k <= horizonDays; k++) {
    const day = d0 + k;
    if (b.weekdays && !b.weekdays.includes(weekdayOfDayNumber(day))) continue;
    const [from, to] = b.window;
    if (k === 0) {
      if (m > to) continue;
      return day * DAY + Math.max(from, m);
    }
    return day * DAY + from;
  }
  return null;
}

/**
 * Próximo acontecimento. `skip` = acontecimentos cotidianos já descartados hoje (sorteio negativo).
 * Acontecimentos de história têm precedência sobre o cotidiano quando começam até o mesmo horário.
 */
export function nextBeat(s: NarrativeSubject, st: Pick<NarrativeState, 'flags' | 'recentBeats'>, now: number, skip: ReadonlySet<string> = new Set()): BeatPick | null {
  const ctx = beatContext(s);
  if (!ctx) return null;
  const flags = new Set(st.flags);
  const arrival = ARRIVAL_SCENARIOS.includes(s.scenarioId);
  let best: BeatPick | null = null;
  let bestRank = Infinity;
  // A história anda em ordem: só o primeiro acontecimento de história ainda não vivido é candidato.
  const storyNext = STORY_BEATS.filter((b) => b.kind === 'story' && b.context === ctx && !flags.has(`beat:${b.id}`) && (!b.scenarios || b.scenarios.includes(s.scenarioId))).sort((a, b) => a.order - b.order)[0];
  for (const b of STORY_BEATS) {
    if (b.context !== ctx || !flagsOk(b, flags) || skip.has(b.id)) continue;
    if (b.kind === 'story') {
      if (b !== storyNext) continue;
    } else {
      // Na história de chegada, o cotidiano escolar só começa depois da primeira manhã.
      if (ctx === 'school' && arrival && !flags.has('school-routine')) continue;
    }
    const at = nextStart(b, now);
    if (at === null) continue;
    const day = dayIndexOf(at);
    if (b.kind === 'daily' && st.recentBeats.some((r) => r.beatId === b.id && r.day === day)) {
      // Já aconteceu hoje: tenta o próximo dia possível.
      const again = nextStart(b, (day + 1) * DAY);
      if (again === null) continue;
      const rank = again * 10 + 5;
      if (rank < bestRank) [best, bestRank] = [{ beat: b, at: again }, rank];
      continue;
    }
    // História primeiro (desempate), depois a ordem declarada.
    const rank = at * 10 + (b.kind === 'story' ? 0 : 5) + Math.min(4, b.order / 100);
    if (rank < bestRank) [best, bestRank] = [{ beat: b, at }, rank];
  }
  return best;
}

/** Substitui marcadores próprios dos acontecimentos ({casa}, {materia}). */
export function fillBeatText(text: string, o: { house: HouseId | null; day: number; slot: number; subject?: string }): string {
  return text.replace(/\{casa\}/g, o.house ? HOUSE_LABEL[o.house] : 'casa').replace(/\{materia\}/g, o.subject ?? subjectFor(o.day, o.slot));
}

/** Aula real da grade (etapa 10): disciplina, professor e uma fala do perfil de ensino. */
export interface BeatSchoolClass {
  subjectName: string;
  teacherName: string;
  teacherLine: string | null;
}

const PARAGRAPHS_BY_LENGTH: Record<NarrativePrefs['length'], number> = { brief: 2, normal: 3, immersive: 5, literary: 99, epic: 99, adaptive: 4 };

/** Elenco canônico (etapa 7): troca só o nome e o papel exibidos; o id estável `npc:<chave>` continua. */
export type BeatCast = Record<string, { name: string; role: string }>;

export function beatPeople(b: BeatDef, s: NarrativeSubject, cast: BeatCast = {}): ScenePerson[] {
  const roles = b.roles.map((k) => {
    const c = cast[k] ?? b.cast?.[k];
    // Papéis genéricos vêm de BEAT_ROLES; NPCs da vida social (etapa 9) vêm só do elenco da cena.
    const r = BEAT_ROLES[k] ?? (c ? { name: c.name, role: c.role, temperament: 'curious' as const } : null);
    return r ? { id: `npc:${k}`, name: c?.name ?? r.name, role: c?.role ?? r.role, temperament: r.temperament, source: 'generic' as const, available: true } : null;
  });
  return [...(b.withFamily && s.livesWithFamily ? s.family.slice(0, 3) : []), ...roles.filter((x): x is NonNullable<typeof x> => x !== null)].slice(0, 12);
}

/** Texto do acontecimento em blocos (narração e falas), na voz e na extensão escolhidas. */
export function beatBlocks(b: BeatDef, o: { sceneId: string; at: number; voice: Voice; prefs: NarrativePrefs; house: HouseId | null; campaignId: string; cast?: BeatCast; school?: BeatSchoolClass | null }): DialogueBlock[] {
  const day = dayIndexOf(o.at);
  const slot = b.id.includes('afternoon') ? 1 : 0;
  const variant = pick(b.variants, `${o.campaignId}:${b.id}:${day}`);
  const max = PARAGRAPHS_BY_LENGTH[o.prefs.length];
  const kept = variant.slice(0, Math.max(2, max));
  return kept.map((raw, i) => {
    const m = /^@([a-z-]+):\s*(.*)$/s.exec(raw);
    const teacherLine = m && m[1] === 'professora' && o.school?.teacherLine ? o.school.teacherLine : null;
    const text = voice(fillBeatText(teacherLine ?? (m ? (m[2] as string) : raw), { house: o.house, day, slot, subject: o.school?.subjectName }), o.voice);
    if (m) {
      const role = BEAT_ROLES[m[1] as string];
      return { id: `${o.sceneId}-b${i}`, speakerKind: 'npc' as const, speakerId: `npc:${m[1]}`, speaker: o.cast?.[m[1] as string]?.name ?? role?.name ?? 'Alguém', text };
    }
    return { id: `${o.sceneId}-b${i}`, speakerKind: 'narrator' as const, speakerId: null, speaker: 'Narrador', text };
  });
}

/** Molda a cena montada pelo SceneManager com os dados do acontecimento. */
export function shapeBeatScene(draft: NarrativeScene, b: BeatDef, o: { subject: NarrativeSubject; prefs: NarrativePrefs; house: HouseId | null; transition: string | null; cast?: BeatCast; school?: BeatSchoolClass | null }): NarrativeScene {
  const s = o.subject;
  const v = { ...s.voice, perspective: o.prefs.perspective };
  const day = dayIndexOf(draft.startAt);
  const blocks = beatBlocks(b, { sceneId: draft.id, at: draft.startAt, voice: v, prefs: o.prefs, house: o.house, campaignId: s.campaignId, cast: o.cast, school: o.school });
  const opening: DialogueBlock[] = [...(o.transition ? [{ id: `${draft.id}-t`, speakerKind: 'narrator' as const, speakerId: null, speaker: 'Narrador', text: o.transition }] : []), ...blocks].slice(0, 30);
  const present = beatPeople(b, s, o.cast);
  const place = findPlace(b.placeId);
  const location = fillBeatText(b.location ?? place?.label ?? draft.location, { house: o.house, day, slot: 0, subject: o.school?.subjectName }).slice(0, 120);
  const last = blocks.filter((x) => x.speakerKind === 'narrator').at(-1)?.text ?? draft.situation;
  const scene: NarrativeScene = {
    ...draft,
    kind: b.sceneKind,
    title: b.title,
    location,
    placeId: b.placeId,
    scenarioOpening: false,
    beatId: b.id,
    present,
    opening,
    context: last.slice(0, 1200),
    situation: (b.decision ? b.decision.prompt : last).slice(0, 600),
    choices: [],
  };
  if (b.decision) {
    const choices = b.decision.options.map((op): SceneChoice => ({
      id: `dec-${b.id}-${op.id}`,
      text: voice(op.text, v).slice(0, 240),
      approach: op.approach,
      tags: op.tags,
      actionId: op.actionId,
      targetIds: op.target ? present.filter((p) => p.id === `npc:${op.target}`).map((p) => p.id) : [],
      quote: op.quote ?? '',
      knownRisk: (op.risk ?? 'unknown') as SceneChoice['knownRisk'],
      riskNote: op.riskNote ?? '',
      limitation: '',
      estimatedMinutes: null,
      available: true,
      unavailableReason: '',
    }));
    return { ...scene, choices, pendingDecision: { prompt: b.decision.prompt, critical: b.decision.critical, choiceIds: choices.map((c) => c.id), kind: b.decision.kind, beatId: b.id } };
  }
  const seeds = [...(place?.seeds ?? [])];
  return {
    ...scene,
    choices: generateChoices({ sceneId: scene.id, sceneNumber: scene.number, batch: 0, present, seeds, prefs: o.prefs, usedTexts: [], previousTexts: [] }),
  };
}
