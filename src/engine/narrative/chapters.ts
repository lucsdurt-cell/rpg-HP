/**
 * ChapterManager (etapa 6, §14–§15, §130). Puro.
 *
 * - Um capítulo tem várias cenas e decisões; títulos refletem o conteúdo real, sem grandiosidade.
 * - Nunca termina com decisão pendente. Ao concluir, vira registro `chapter` da memória (etapa 5)
 *   com resumo baseado em registros confirmados e o texto integral em `bodies`.
 */
import { NarrativeWindows } from '@/data/rules/narrativeRules';
import type { EntryInput } from '@/engine/memory/records';
import type { ChapterBody } from '@/services/validation/memorySchemas';
import type { DialogueBlock, NarrativeChapter, NarrativeState, ReadingBlock } from '@/services/validation/narrativeSchemas';
import { activeArc } from './arcs';
import { clip } from './text';

export function newChapter(state: NarrativeState, at: number, title: string): NarrativeChapter {
  const n = state.counters.chapter + 1;
  return {
    id: `chp-${n}`,
    number: n,
    title: clip(title || `Capítulo ${n}`, 160),
    arcId: activeArc(state)?.id ?? null,
    startAt: at,
    endAt: null,
    sceneCount: 0,
    characters: [],
    decisions: [],
    events: [],
    status: 'ongoing',
    summary: '',
    bodyLines: [],
    part: 1,
    sagaId: state.sagas.find((s) => s.state === 'active')?.id ?? null,
    locations: [],
    memoryRefs: [],
  };
}

export function appendBody(ch: NarrativeChapter, lines: string[]): NarrativeChapter {
  return { ...ch, bodyLines: [...ch.bodyLines, ...lines.map((l) => l.slice(0, 2000))].slice(-NarrativeWindows.bodyLines) };
}

/** Acrescenta blocos ao texto corrido do capítulo (janela; o integral está em `bodyLines`). */
export function appendReading(state: NarrativeState, blocks: ReadingBlock[]): NarrativeState {
  if (blocks.length === 0) return state;
  const ids = new Set(blocks.map((b) => b.id));
  return { ...state, reading: [...state.reading.filter((b) => !ids.has(b.id)), ...blocks].slice(-NarrativeWindows.reading) };
}

/** Converte blocos de narração/abertura em blocos de leitura. */
export function readingFrom(blocks: DialogueBlock[], at: number, sceneId: string, prefix: string, firstIsTransition = false): ReadingBlock[] {
  return blocks
    .filter((b) => b.speakerKind !== 'mechanic')
    .map((b, i) => ({
      id: `${prefix}-r${i}`,
      kind: firstIsTransition && i === 0 ? 'transition' : b.speakerKind === 'npc' || b.speakerKind === 'protagonist' ? 'dialogue' : b.speakerKind === 'thought' ? 'thought' : 'narration',
      speakerId: b.speakerId,
      speaker: b.speakerKind === 'npc' || b.speakerKind === 'protagonist' ? b.speaker : '',
      text: b.text,
      at,
      sceneId,
    }));
}

export function canCompleteChapter(state: NarrativeState): { ok: true } | { ok: false; message: string } {
  if (!state.chapter) return { ok: false, message: 'Não há capítulo em andamento.' };
  if (state.scene?.pendingDecision) return { ok: false, message: `Há uma decisão pendente: ${state.scene.pendingDecision.prompt} Resolva-a ou ignore-a explicitamente antes de encerrar o capítulo.` };
  if (state.chapter.sceneCount === 0 && (state.scene?.interactions.length ?? 0) === 0) return { ok: false, message: 'O capítulo ainda não tem nenhuma ação registrada.' };
  return { ok: true };
}

export interface ChapterCompletion {
  state: NarrativeState;
  entry: EntryInput;
  body: Omit<ChapterBody, 'campaignId'>;
}

/**
 * Conclui o capítulo atual: resumo factual (cenas, decisões e acontecimentos registrados), registro
 * de memória e corpo integral. O próximo capítulo começa na próxima cena.
 */
export function completeChapter(state: NarrativeState, at: number, protagonistId: string): ChapterCompletion | { error: string } {
  const can = canCompleteChapter(state);
  if (!can.ok) return { error: can.message };
  const ch = state.chapter as NarrativeChapter;
  const scenes = [...state.pastScenes.filter((s) => s.chapterId === ch.id).map((s) => s.title), ...(state.scene && state.scene.chapterId === ch.id ? [state.scene.title] : [])];
  const uniqueScenes = [...new Set(scenes)];
  const happened = state.pastScenes.filter((s) => s.chapterId === ch.id && s.summary).map((s) => clip(s.summary, 300));
  const summary = clip(
    [`Cenas: ${uniqueScenes.join('; ') || '—'}.`, ch.decisions.length ? `${ch.decisions.length} decisão(ões) registrada(s).` : 'Nenhuma decisão importante registrada.', ...happened.slice(-3)].join(' '),
    2000,
  );
  // Título modesto: o da primeira cena; com várias cenas, primeira e última.
  const title = uniqueScenes.length > 1 ? clip(`${uniqueScenes[0]} — ${uniqueScenes[uniqueScenes.length - 1]}`, 160) : ch.title;
  const done: NarrativeChapter = { ...ch, title, endAt: at, status: 'done', summary, sceneCount: ch.sceneCount + (state.scene?.chapterId === ch.id ? 1 : 0) };
  const text = done.bodyLines.join('\n\n');
  const entry: EntryInput = {
    id: `chapter:${ch.id}`,
    at: ch.startAt,
    title: `Capítulo ${ch.number}: ${title}`,
    text: summary,
    importance: 'relevant',
    entities: [protagonistId, ...ch.characters].slice(0, 80),
    visibility: { level: 'protagonist', knownBy: [protagonistId] },
    source: { kind: 'narrative', ref: ch.id },
    tags: ['capitulo'],
    refs: [...ch.decisions.map((id) => ({ kind: 'decision' as const, id, rel: 'part-of' as const })), ...ch.events.map((id) => ({ kind: 'event' as const, id, rel: 'part-of' as const }))].slice(0, 60),
    data: {
      kind: 'chapter',
      number: ch.number,
      arcId: ch.arcId,
      endAt: at,
      locations: [...new Set(state.pastScenes.filter((s) => s.chapterId === ch.id).map((s) => s.location))].slice(0, 30),
      characters: ch.characters.slice(0, 80),
      summary: { happened: happened.slice(0, 30), decisions: ch.decisions.slice(0, 30), consequences: [], stateChanges: [], discoveries: [], promises: [], objectives: [], openQuestions: [] },
      state: 'done',
      demo: false,
      bodyChars: text.length,
    },
  };
  const { bodyLines: _omit, ...header } = done;
  void _omit;
  const arcs = state.arcs.map((a) => (a.id === ch.arcId ? { ...a, chapterIds: [...a.chapterIds, ch.id].slice(-400) } : a));
  return {
    state: { ...state, chapter: null, reading: [], arcs, pastChapters: [...state.pastChapters, header].slice(-NarrativeWindows.pastChapters) },
    entry,
    body: { id: entry.id, text: text.slice(0, 200_000), dialogues: [], actions: [], mechanicalResults: [] },
  };
}
