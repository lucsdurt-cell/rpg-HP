/**
 * Núcleo do estado narrativo (NarrativeEngine, etapa 6 §9). Puro.
 *
 * - Cada campanha tem seu estado narrativo, separado das preferências visuais.
 * - Recarregar a página NUNCA cria cena: a cena atual é lida do estado salvo (§9, §131).
 * - Janelas limitadas; o que sai delas está na memória (capítulos e decisões).
 */
import { DEFAULT_PREFS, NARRATIVE_RULES_VERSION, NarrativeWindows } from '@/data/rules/narrativeRules';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import {
  NARRATIVE_SCHEMA_VERSION,
  type Interaction,
  type NarrativePrefs,
  type NarrativeScene,
  type NarrativeState,
} from '@/services/validation/narrativeSchemas';
import { initialArc } from './arcs';
import { appendBody, appendReading, newChapter, readingFrom } from './chapters';
import { buildScene, sceneChoices, type SceneInput } from './scenes';
import { narrativeSubject, type NarrativeSubject } from './subject';
import { clip } from './text';

/** Preferências iniciais a partir das preferências narrativas da criação (etapa 2). */
export function prefsFromCreation(c: CampaignRecord): NarrativePrefs {
  const n = c.settings.narrative;
  // Etapa 7.2: Literário por padrão; "resumido" na criação vira Breve.
  const length: NarrativePrefs['length'] = n.detail === 'summary' ? 'brief' : 'literary';
  const dialogues: NarrativePrefs['dialogues'] = n.dialogues === 'few' ? 'few' : n.dialogues === 'detailed' ? 'predominant' : 'many';
  const choiceMode: NarrativePrefs['choiceMode'] = n.choices === 'few' ? 'compact' : n.choices === 'many' ? 'extended' : 'wide';
  const pace: NarrativePrefs['pace'] = n.pacing === 'scene' ? 'slow' : n.pacing === 'long-periods' ? 'fast' : n.pacing === 'daily' ? 'balanced' : 'adaptive';
  const style: NarrativePrefs['style'] = n.style === 'custom' ? 'custom' : n.detail === 'cinematic' ? 'cinematic' : 'balanced';
  return { ...DEFAULT_PREFS, length, dialogues, choiceMode, pace, style, customStyle: n.customStyle, perspective: n.perspective };
}

export function startNarrative(c: CampaignRecord, stateRevision: number): NarrativeState {
  const prefs = prefsFromCreation(c);
  const subject = { ...narrativeSubject(c), voice: { ...narrativeSubject(c).voice, perspective: prefs.perspective } };
  const arc = initialArc(subject, 'arc-1');
  const base: NarrativeState = {
    schemaVersion: NARRATIVE_SCHEMA_VERSION,
    rulesVersion: NARRATIVE_RULES_VERSION,
    status: 'active',
    startedAt: subject.now,
    counters: { chapter: 0, scene: 0, interaction: 0, arc: 1 },
    chapter: null,
    pastChapters: [],
    scene: null,
    pastScenes: [],
    arcs: [arc],
    sagas: [],
    flags: [],
    recentBeats: [],
    reading: [],
    prefs,
    lastOutcome: null,
    processed: [],
    usage: { calls: 0, failures: 0, inputTokens: 0, outputTokens: 0, estimatedCalls: 0, localTurns: 0 },
  };
  return openScene(base, subject, { reason: 'opening', stateRevision });
}

/** Abre uma nova cena (fechando a atual); inicia capítulo quando não houver um em andamento. */
export function openScene(
  state: NarrativeState,
  subject: NarrativeSubject,
  o: Pick<SceneInput, 'reason' | 'stateRevision' | 'placeId' | 'customLocation' | 'transition'> & {
    /** Ajusta a cena montada (acontecimentos de história, 7.2). */
    shape?: (draft: NarrativeScene) => NarrativeScene;
    /** Título do capítulo, quando esta cena abrir um capítulo novo. */
    chapterTitle?: string;
  },
): NarrativeState {
  let st = closeScene(state, subject.now);
  const number = st.counters.scene + 1;
  const built = buildScene({ subject, prefs: st.prefs, chapterId: st.chapter?.id ?? `chp-${st.counters.chapter + 1}`, number, stateRevision: o.stateRevision, placeId: o.placeId, customLocation: o.customLocation, reason: o.reason, transition: o.transition });
  const draft = o.shape ? o.shape(built) : built;
  if (!st.chapter) {
    const ch = newChapter(st, subject.now, o.chapterTitle ?? draft.title);
    st = { ...st, chapter: ch, counters: { ...st.counters, chapter: ch.number }, arcs: st.arcs };
  }
  const chapter = st.chapter as NonNullable<NarrativeState['chapter']>;
  const scene: NarrativeScene = { ...draft, chapterId: chapter.id };
  const characters = [...new Set([...chapter.characters, ...scene.present.map((p) => p.id)])].slice(-80);
  const header = `— ${scene.title} (${scene.location}) —`;
  const locations = [...new Set([...chapter.locations, scene.location])].slice(-40);
  const heading = { id: `${scene.id}-h`, kind: 'heading' as const, speakerId: null, speaker: '', text: scene.title || scene.location, at: scene.startAt, sceneId: scene.id };
  const next: NarrativeState = {
    ...st,
    counters: { ...st.counters, scene: number },
    scene,
    chapter: appendBody({ ...chapter, characters, locations }, [header, ...scene.opening.map((b) => (b.speakerKind === 'npc' ? `${b.speaker}: ${b.text}` : b.text))]),
  };
  return appendReading(next, [heading, ...readingFrom(scene.opening, scene.startAt, scene.id, scene.id, !!o.transition || !!scene.opening[0]?.id.endsWith('-t'))]);
}

/** Fecha a cena atual, guardando um resumo curto (o texto integral está no corpo do capítulo). */
export function closeScene(state: NarrativeState, at: number): NarrativeState {
  const sc = state.scene;
  if (!sc) return state;
  const last = sc.interactions.at(-1);
  const summary = clip(
    sc.interactions
      .slice(-3)
      .map((i) => i.outcomes.map((o) => o.summary).join(' '))
      .filter(Boolean)
      .join(' ') || sc.situation,
    600,
  );
  const entry = { id: sc.id, chapterId: sc.chapterId, number: sc.number, kind: sc.kind, title: sc.title, startAt: sc.startAt, endAt: Math.max(sc.startAt, last?.endAt ?? at, at), location: sc.location, interactions: sc.interactions.length + sc.olderInteractions, summary };
  const chapter = state.chapter && state.chapter.id === sc.chapterId ? { ...state.chapter, sceneCount: state.chapter.sceneCount + 1 } : state.chapter;
  return { ...state, scene: null, chapter, pastScenes: [...state.pastScenes, entry].slice(-NarrativeWindows.pastScenes) };
}

/** Acrescenta uma interação à cena (janela limitada; as antigas viram contagem). */
export function appendInteraction(scene: NarrativeScene, it: Interaction): NarrativeScene {
  const list = [...scene.interactions.filter((i) => i.id !== it.id), it];
  const overflow = Math.max(0, list.length - NarrativeWindows.interactionsPerScene);
  return { ...scene, interactions: list.slice(overflow), olderInteractions: scene.olderInteractions + overflow };
}

/** Novas sugestões de escolha (§90): preserva cena, estado e decisões; não passa o tempo. */
export function regenerateChoices(state: NarrativeState, scenarioId: string): NarrativeState {
  const sc = state.scene;
  // Num ponto de decisão, as opções são as da situação (não são trocadas por sugestões genéricas).
  if (!sc || sc.pendingDecision) return state;
  const batch = sc.choiceBatch + 1;
  return { ...state, scene: { ...sc, choiceBatch: batch, choices: sceneChoices(sc, null, state.prefs, batch, scenarioId) } };
}

export function rememberProcessed(state: NarrativeState, id: string): NarrativeState {
  return { ...state, processed: [...state.processed.filter((p) => p !== id), id].slice(-NarrativeWindows.processed) };
}
