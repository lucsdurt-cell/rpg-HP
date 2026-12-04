/**
 * Chapéu Seletor (etapa 10, §17–§22). Puro e determinístico.
 *
 * Compatibilidade de cada casa calculada da PERSONALIDADE (traços 0–100 em torno de 50), dos valores,
 * das motivações e do arquétipo escolhidos na criação, com os atributos efetivos contando pouco e com
 * teto. Linhagem, família e origem NUNCA entram. O sorteio final continua o da etapa 7.2 (`pickHouse`,
 * com o gerador persistido do motor): perfis diferentes dão probabilidades diferentes, nunca
 * certezas — e pedidos explícitos do jogador continuam pesando muito (o Chapéu considera a escolha).
 */
import { HOUSES } from '@/data/school/houses';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { HouseId } from './timetable';

export const HAT_RULES = {
  /** Peso-base de toda casa (nenhuma fica impossível sem pedido de "não"). */
  base: 10,
  /** Escala do traço: (valor − 50)/50 × peso × traitScale. */
  traitScale: 6,
  valueScale: 4,
  motivationScale: 3,
  archetypeScale: 4,
  /** Atributos (soma dos três da afinidade tradicional) contam no máximo isto. */
  attributeCap: 6,
  /** Peso mínimo (antes de pedidos). */
  floor: 2,
} as const;

const ATTR_AFFINITY: Record<HouseId, string[]> = {
  gryffindor: ['willpower', 'agility', 'charisma'],
  hufflepuff: ['constitution', 'willpower', 'wisdom'],
  ravenclaw: ['intelligence', 'wisdom', 'perception'],
  slytherin: ['charisma', 'magicalControl', 'intelligence'],
};

export interface HatInput {
  traits: Partial<Record<string, number>>;
  values: readonly string[];
  motivations: readonly string[];
  archetype: string | null;
  /** Atributos efetivos (pontos inteiros). */
  attrs: Partial<Record<string, number>>;
}

export interface HatReading {
  weights: Record<HouseId, number>;
  /** Três maiores contribuições por casa (explicação verificável). */
  reasons: Record<HouseId, string[]>;
}

export function hatInputOf(c: CampaignRecord, attrs: Partial<Record<string, number>>): HatInput {
  const p = c.state.protagonist as unknown as {
    personality?: { traits?: Record<string, number>; values?: string[]; archetypeId?: string };
    motivations?: { ids?: string[] } | string[];
  };
  const mot = Array.isArray(p.motivations) ? p.motivations : (p.motivations?.ids ?? []);
  return { traits: p.personality?.traits ?? {}, values: p.personality?.values ?? [], motivations: mot, archetype: p.personality?.archetypeId ?? null, attrs };
}

/** Compatibilidade com cada casa (sem pedidos; estes ficam com a cena da Seleção). */
export function hatReading(input: HatInput): HatReading {
  const weights = {} as Record<HouseId, number>;
  const reasons = {} as Record<HouseId, string[]>;
  for (const h of HOUSES) {
    const parts: Array<[string, number]> = [];
    for (const [trait, w] of Object.entries(h.hatTraits)) {
      const v = input.traits[trait];
      if (typeof v === 'number') parts.push([`traço ${trait}`, ((v - 50) / 50) * (w ?? 0) * HAT_RULES.traitScale]);
    }
    for (const v of input.values) if (h.hatValues[v]) parts.push([`valor ${v}`, (h.hatValues[v] ?? 0) * HAT_RULES.valueScale]);
    for (const m of input.motivations) if (h.hatMotivations[m]) parts.push([`motivação ${m}`, (h.hatMotivations[m] ?? 0) * HAT_RULES.motivationScale]);
    if (input.archetype && h.hatArchetypes[input.archetype]) parts.push([`arquétipo ${input.archetype}`, (h.hatArchetypes[input.archetype] ?? 0) * HAT_RULES.archetypeScale]);
    const attrSum = ATTR_AFFINITY[h.id].reduce((s, a) => s + Math.max(0, input.attrs[a] ?? 0), 0);
    parts.push(['atributos', Math.min(HAT_RULES.attributeCap, attrSum / 3)]);
    const total = HAT_RULES.base + parts.reduce((s, [, x]) => s + x, 0);
    weights[h.id] = Math.max(HAT_RULES.floor, Math.round(total * 100) / 100);
    reasons[h.id] = parts.filter(([, x]) => x > 0).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  }
  return { weights, reasons };
}
