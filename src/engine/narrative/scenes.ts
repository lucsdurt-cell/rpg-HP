/**
 * SceneManager (etapa 6, §10–§13). Puro.
 *
 * Monta cenas a partir de dados confirmados: cenário da criação, lugar, família viva, data e hora do
 * relógio do mundo. Não revela história futura, não impõe profecia nem casa, não concede itens nem
 * relações (§11). NPCs genéricos são originais e marcados como tais (lore completa: etapa 7).
 */
import { findPlace, PLACES, SCENARIO_OPENINGS, type ChoiceSeed, type PlaceTemplate } from '@/data/narrative/places';
import type { DialogueBlock, NarrativePrefs, NarrativeScene, ScenePerson, SceneKind } from '@/services/validation/narrativeSchemas';
import { generateChoices } from './choiceGenerator';
import type { NarrativeSubject } from './subject';
import { pick, voice } from './text';

export interface SceneInput {
  subject: NarrativeSubject;
  prefs: NarrativePrefs;
  chapterId: string;
  number: number;
  stateRevision: number;
  /** Lugar; quando ausente, usa o cenário inicial. */
  placeId?: string;
  /** Rótulo de local digitado pelo jogador quando não há modelo ("vou até o lago"). */
  customLocation?: string;
  reason: 'opening' | 'move' | 'next' | 'resume' | 'time-skip';
  /** Linha de transição (ex.: relatório resumido de um avanço de tempo já confirmado pelo motor). */
  transition?: string;
}

/** Lugares disponíveis agora (escola só em período letivo; casa só para quem mora com a família). */
export function availablePlaces(s: NarrativeSubject): PlaceTemplate[] {
  return PLACES.filter((p) => (p.school ? s.inSchoolTerm : true));
}

/** Encontra o lugar citado no texto (palavras normalizadas) entre os disponíveis. */
export function placeFromText(normalized: string, s: NarrativeSubject): PlaceTemplate | null {
  for (const p of availablePlaces(s)) if (p.keywords.some((k) => normalized.includes(k))) return p;
  return null;
}

function genericPeople(place: PlaceTemplate, sceneId: string): ScenePerson[] {
  return place.roles.map((r) => ({ id: `npc:${sceneId}:${r.key}`, name: r.name, role: r.role, temperament: r.temperament, source: 'generic' as const, available: true }));
}

function homePlace(p: PlaceTemplate) {
  return p.timeLocationId === 'home';
}

export function buildScene(input: SceneInput): NarrativeScene {
  const { subject: s, prefs } = input;
  const opening = input.reason === 'opening' ? (SCENARIO_OPENINGS[s.scenarioId] ?? SCENARIO_OPENINGS.custom) : null;
  const place = findPlace(input.placeId ?? opening?.placeId ?? 'home-living') ?? (PLACES[0] as PlaceTemplate);
  const id = `scn-${input.number}`;
  const withFamily = homePlace(place) && (opening ? opening.withFamily && s.livesWithFamily : s.livesWithFamily);
  const present: ScenePerson[] = [...(withFamily ? s.family.slice(0, 3) : []), ...genericPeople(place, id)];
  const v = { ...s.voice, perspective: prefs.perspective };
  const k = `${s.campaignId}:${id}`;
  const blocks: DialogueBlock[] = [];
  const say = (text: string) => blocks.push({ id: `${id}-o${blocks.length}`, speakerKind: 'narrator', speakerId: null, speaker: 'Narrador', text: voice(text, v) });
  if (input.transition) say(input.transition);
  say(pick(place.openings, `${k}:open`));
  opening?.lines.forEach((l) => say(l));
  if (input.customLocation) say(`O lugar: ${input.customLocation}.`);
  if (withFamily && s.family.length > 0 && present.some((p) => p.source === 'family')) {
    const names = present.filter((p) => p.source === 'family').map((p) => `${p.name} (${p.role})`);
    say(`Em casa: ${names.join(', ')}.`);
  }
  const location = input.customLocation || (input.reason === 'opening' && s.locationLabel ? s.locationLabel : place.label);
  const seeds: ChoiceSeed[] = [...(opening?.seeds ?? []), ...place.seeds];
  const kind: SceneKind = opening?.kind ?? place.kind;
  const scene: NarrativeScene = {
    id,
    chapterId: input.chapterId,
    number: input.number,
    kind,
    title: opening?.title ?? place.label,
    startAt: s.now,
    location: location.slice(0, 120),
    placeId: place.id,
    scenarioOpening: opening !== null,
    beatId: '',
    context: voice(opening?.situation ?? pick(place.situations, `${k}:sit`), v),
    present,
    opening: blocks,
    situation: voice(opening?.situation ?? pick(place.situations, `${k}:sit`), v),
    // Objetivos conhecidos = os declarados pelo jogador (nunca inventados, §11).
    objectives: s.goals.slice(0, 4),
    constraints: place.school && !s.inSchoolTerm ? ['Fora do período letivo.'] : [],
    choices: [],
    choiceBatch: 0,
    interactions: [],
    olderInteractions: 0,
    pendingDecision: null,
    status: 'active',
    refs: { stateRevision: input.stateRevision, clockAt: s.now },
  };
  return { ...scene, choices: sceneChoices({ ...scene, choices: [] }, seeds, prefs, 0, s.scenarioId) };
}

/** Sementes da cena: as do cenário de abertura (quando for o caso) + as do lugar. */
export function sceneSeeds(scene: Pick<NarrativeScene, 'placeId' | 'scenarioOpening'>, scenarioId: string): ChoiceSeed[] {
  const opening = scene.scenarioOpening ? (SCENARIO_OPENINGS[scenarioId] ?? null) : null;
  return [...(opening?.seeds ?? []), ...(findPlace(scene.placeId)?.seeds ?? [])];
}

export function sceneChoices(scene: NarrativeScene, seeds: ChoiceSeed[] | null, prefs: NarrativePrefs, batch: number, scenarioId: string) {
  const allSeeds = seeds ?? sceneSeeds(scene, scenarioId);
  const used = scene.interactions.map((i) => i.choiceText).filter(Boolean);
  return generateChoices({
    sceneId: scene.id,
    sceneNumber: scene.number,
    batch,
    present: scene.present,
    seeds: allSeeds,
    prefs,
    usedTexts: used,
    previousTexts: scene.choices.map((c) => c.text),
  });
}

/** Detalhes observáveis do lugar (revelados por observar/investigar com sucesso). */
export function placeDetails(placeId: string): string[] {
  return findPlace(placeId)?.details ?? [];
}
