/**
 * Pontos de decisão da história (etapa 7.2 §8). Puro.
 *
 * A Seleção das casas é a primeira grande decisão de quem chega a Hogwarts. O jogador decide o que
 * PEDE (ou se não pede nada); quem decide a casa é o motor: o Chapéu leva em conta o pedido, o que
 * está registrado na ficha (atributos efetivos e a preferência declarada na criação) e um sorteio do
 * gerador persistido (`narrative-resolve`). O resultado é permanente: `assignedHouse` só passa de
 * `null` para uma casa uma única vez, aqui. Pesos documentados em BALANCING §12.
 */
import { HOUSE_LABEL, type HouseId } from '@/data/narrative/storyBeats';
import { executeCommand } from '@/engine/mechanics/commands';
import { attributeView } from '@/engine/mechanics/attributes';
import { campaignContext, engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { executeMemoryCommand } from '@/engine/memory/commands';
import type { EntryInput } from '@/engine/memory/records';
import { normalizeText } from '@/engine/memory/normalize';
import { HOUSE_IDS, type AttributeId } from '@/types/creationEnums';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { DialogueBlock, NarrativeScene, SceneChoice, StepOutcome } from '@/services/validation/narrativeSchemas';
import { clip, voice, type Voice } from './text';

/** Afinidades de cada casa com atributos efetivos (cada ponto efetivo soma 1 ao peso). */
import { hatInputOf, hatReading } from '@/engine/school/sorting';

export const SORTING_RULES = {
  base: 10,
  affinity: {
    gryffindor: ['willpower', 'agility', 'charisma'],
    hufflepuff: ['constitution', 'willpower', 'wisdom'],
    ravenclaw: ['intelligence', 'wisdom', 'perception'],
    slytherin: ['charisma', 'magicalControl', 'intelligence'],
  } satisfies Record<HouseId, AttributeId[]>,
  /** Pedido explícito: o Chapéu considera muito a escolha de quem pede. */
  requestFactor: 8,
  /** Preferência declarada na criação, quando o jogador deixa o Chapéu decidir. */
  desiredFactor: 2,
} as const;

export type SortingRequest = { kind: 'request'; house: HouseId } | { kind: 'avoid'; house: HouseId } | { kind: 'hat' | 'ask' | 'argue' | 'joke' | 'silent' };

const HOUSE_WORDS: [HouseId, RegExp][] = [
  ['gryffindor', /grifin[oó]ria|gryffindor/],
  ['hufflepuff', /lufa|hufflepuff/],
  ['ravenclaw', /corvinal|ravenclaw/],
  ['slytherin', /sonserina|slytherin/],
];

/** O que o jogador pediu (escolha numerada ou texto livre). */
export function sortingRequestFrom(choice: SceneChoice | null, text: string): SortingRequest {
  if (choice) {
    const id = choice.id.replace(/^dec-hog-sorting-/, '');
    const m = /^(req|avoid)-(\w+)$/.exec(id);
    if (m && (HOUSE_IDS as readonly string[]).includes(m[2] as string)) return { kind: m[1] === 'req' ? 'request' : 'avoid', house: m[2] as HouseId };
    if (id === 'ask' || id === 'argue' || id === 'joke' || id === 'silent') return { kind: id };
    return { kind: 'hat' };
  }
  const n = normalizeText(text);
  for (const [house, re] of HOUSE_WORDS) {
    const hit = re.exec(n);
    if (!hit) continue;
    const before = n.slice(Math.max(0, hit.index - 24), hit.index);
    return /\b(nao|menos|nunca|jamais|qualquer uma menos)\b/.test(before) ? { kind: 'avoid', house } : { kind: 'request', house };
  }
  if (/o que (voce|vc) (ve|enxerga|acha)|por que|pergunt/.test(n)) return { kind: 'ask' };
  return { kind: 'hat' };
}

/** Pesos por casa (inteiros ≥ 0) a partir da ficha e do pedido. */
export function sortingWeights(c: CampaignRecord, req: SortingRequest): Record<HouseId, number> {
  const ch = engineCharacterFromCampaign(c);
  const desired = c.state.protagonist.education.desiredHouse;
  const attrs: Record<string, number> = {};
  for (const h of HOUSE_IDS) for (const a of SORTING_RULES.affinity[h]) attrs[a] = Math.max(0, Math.floor(attributeView(ch, a).effective));
  // Etapa 10: compatibilidade pela personalidade, valores, motivações e arquétipo (nunca linhagem).
  const hat = hatReading(hatInputOf(c, attrs)).weights;
  const out = {} as Record<HouseId, number>;
  for (const h of HOUSE_IDS) {
    let w = hat[h];
    if (req.kind === 'request' && req.house === h) w *= SORTING_RULES.requestFactor;
    else if (req.kind !== 'request' && req.kind !== 'avoid' && desired === h) w *= SORTING_RULES.desiredFactor;
    if (req.kind === 'avoid' && req.house === h) w = 0;
    out[h] = w;
  }
  return out;
}

export function pickHouse(weights: Record<HouseId, number>, roll: number): HouseId {
  const total = HOUSE_IDS.reduce((s, h) => s + weights[h], 0);
  let x = Math.max(0, Math.min(0.999_999, roll)) * total;
  for (const h of HOUSE_IDS) {
    if (x < weights[h]) return h;
    x -= weights[h];
  }
  return HOUSE_IDS.find((h) => weights[h] > 0) ?? 'hufflepuff';
}

const HAT_LINES: Record<SortingRequest['kind'], string> = {
  request: 'Hum. Você pede com convicção. Pedidos contam — mais do que a maioria imagina.',
  avoid: 'Não essa? Interessante. Saber o que não se quer também é saber alguma coisa.',
  hat: 'Deixa comigo, então? Pois bem. Vejo pouca coisa aprendida e muita coisa por aprender.',
  ask: 'O que eu vejo? Vejo alguém que ainda não sabe do que é capaz — e isso não é defeito, é começo.',
  argue: 'Você discute comigo? Ótimo. Gente que discute com um chapéu costuma ter opinião sobre muita coisa.',
  joke: 'Lavado? Mil anos, nenhuma lavagem e nenhuma reclamação até hoje. Até agora.',
  silent: 'Pensando o mínimo possível… ainda assim, pensa. Eu escuto mesmo o que não é dito.',
};

export interface SortingResult {
  campaign: CampaignRecord;
  house: HouseId;
  outcome: StepOutcome;
  blocks: DialogueBlock[];
  entries: EntryInput[];
}

/**
 * Resolve a Seleção: sorteio pelo motor, casa gravada uma única vez, decisão registrada na memória
 * como fundamental. Nunca roda duas vezes: com casa já definida, devolve erro.
 */
export function resolveSorting(c0: CampaignRecord, scene: NarrativeScene, o: { opId: string; choice: SceneChoice | null; text: string; voice: Voice }): SortingResult | { error: string } {
  if (c0.state.protagonist.education.assignedHouse) return { error: 'A casa já foi definida e não muda.' };
  const req = sortingRequestFrom(o.choice, o.text);
  const weights = sortingWeights(c0, req);
  const res = executeCommand(engineCharacterFromCampaign(c0), { type: 'narrative-resolve', operationId: o.opId, check: null, rolls: 1 }, campaignContext(c0), 'engine');
  if (!res.ok) return { error: res.message };
  const roll = (res.result as { rolls: number[] }).rolls[0] ?? 0;
  const house = pickHouse(weights, roll);
  const label = HOUSE_LABEL[house];
  const p = c0.state.protagonist;
  const campaign: CampaignRecord = {
    ...c0,
    state: { ...c0.state, mechanics: res.mechanics, protagonist: { ...p, education: { ...p.education, assignedHouse: house } } },
  };
  const honored = req.kind === 'request' && req.house === house;
  const v = o.voice;
  const b = (i: number, kind: 'npc' | 'narrator', text: string): DialogueBlock => ({ id: `${o.opId}-sort${i}`, speakerKind: kind, speakerId: kind === 'npc' ? 'npc:chapeu' : null, speaker: kind === 'npc' ? 'Chapéu Seletor' : 'Narrador', text: voice(text, v) });
  const blocks: DialogueBlock[] = [
    ...(o.choice ? [] : o.text.trim() ? [{ id: `${o.opId}-sortp`, speakerKind: 'protagonist' as const, speakerId: p.id, speaker: v.name, text: clip(o.text, 1000) }] : []),
    b(0, 'npc', HAT_LINES[req.kind]),
    b(1, 'narrator', 'Por um momento longo demais, nada acontece. O salão parece ter parado de respirar; só a voz dentro do chapéu continua, murmurando coisas que ninguém mais ouve.'),
    b(2, 'npc', honored ? `Se é o que você quer… e eu vejo que pode ser. Que seja ${label.toUpperCase()}!` : `Já sei. Melhor que seja… ${label.toUpperCase()}!`),
    b(3, 'narrator', `O nome da casa ecoa pelo salão. A mesa da ${label} explode em aplausos, e o chapéu é tirado da ⟨sua cabeça|cabeça de {n}|minha cabeça⟩ com a mesma calma com que foi colocado.`),
  ];
  const situationText = clip(scene.situation, 1000);
  const dec = executeMemoryCommand(
    {
      type: 'record-decision', operationId: `${o.opId}:dec`, at: c0.state.time.clock.now, title: `Seleção: ${label}`, situation: situationText,
      participants: [p.id, 'npc:chapeu'], options: scene.choices.slice(0, 12).map((x) => ({ id: x.id, label: clip(x.text, 200), available: x.available })),
      choiceId: o.choice?.id ?? null, customAction: o.choice ? '' : clip(o.text, 1000),
      result: clip(`O Chapéu Seletor escolheu ${label}${req.kind === 'request' ? (honored ? ', atendendo ao pedido' : ', apesar do pedido') : ''}.`, 1000),
      immediate: [`Casa definida: ${label}.`], importance: 'fundamental', location: clip(scene.location, 120), entities: [p.id],
    },
    { campaignId: c0.id, protagonistId: p.id, now: c0.state.time.clock.now, existing: null },
    'engine',
  );
  const entries = dec.ok ? dec.create : [];
  const outcome: StepOutcome = {
    actionId: o.choice?.actionId ?? 'say', approach: o.choice?.approach ?? 'direct', grade: 'automatic', feasibility: 'possible',
    summary: clip(`Seleção concluída: ${label}.`, 400), reason: '', check: null, minutes: 0,
    report: [`Casa atribuída pelo Chapéu Seletor: ${label} (permanente).`], reactions: [], consequences: [{ kind: 'information', text: `Agora ${v.perspective === 'first' ? 'sou' : 'é'} da ${label}.`, future: true }], skipped: false,
  };
  return { campaign, house, outcome, blocks, entries };
}
