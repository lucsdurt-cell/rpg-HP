/**
 * View models da Enciclopédia (etapa 7F). Puro.
 *
 * Nunca mostra entidades nem afirmações `secret`/`hidden`. Com uma data (`until`, a data da campanha),
 * esconde acontecimentos e coisas que ainda não existem nessa data, para não adiantar a história.
 */
import { normalizeText } from '@/engine/memory/normalize';
import { SOURCE_BY_ID } from '@/data/lore/sources';
import type { LoreEntity, LoreKind } from '@/types/lore';
import { validAt, type Moment } from './canon';

export const KIND_GROUPS: { id: string; label: string; kinds: LoreKind[] }[] = [
  { id: 'personagens', label: 'Personagens', kinds: ['character'] },
  { id: 'familias', label: 'Famílias', kinds: ['family'] },
  { id: 'locais', label: 'Locais', kinds: ['location'] },
  { id: 'instituicoes', label: 'Instituições e grupos', kinds: ['institution', 'organization'] },
  { id: 'historia', label: 'História', kinds: ['event', 'era'] },
  { id: 'feiticos', label: 'Feitiços', kinds: ['spell'] },
  { id: 'pocoes', label: 'Poções e ingredientes', kinds: ['potion', 'ingredient', 'plant'] },
  { id: 'criaturas', label: 'Criaturas e animais', kinds: ['creature', 'creature-individual'] },
  { id: 'objetos', label: 'Objetos e vassouras', kinds: ['artifact', 'broom', 'wand', 'wand-wood', 'wand-core'] },
  { id: 'cultura', label: 'Matérias, leis e costumes', kinds: ['discipline', 'sport', 'transport', 'law', 'concept', 'culture', 'tradition', 'language', 'profession', 'knowledge'] },
];

const GROUP_OF = new Map<LoreKind, string>(KIND_GROUPS.flatMap((g) => g.kinds.map((k) => [k, g.label] as const)));

export interface EncyclopediaRow {
  id: string;
  name: string;
  group: string;
  summary: string;
}

export interface EncyclopediaEntry extends EncyclopediaRow {
  aliases: string[];
  facts: string[];
  sources: string[];
  checked: boolean;
  confidence: string;
  futureNote: string | null;
}

function visibleAt(e: LoreEntity, until: Moment | null): boolean {
  if (e.visibility === 'secret' || e.visibility === 'hidden') return false;
  if (!until) return true;
  if (e.kind === 'event') return validAt({ from: e.end ?? e.date, to: null }, until);
  return e.existence.from ? validAt({ from: e.existence.from, to: null }, until) : true;
}

export function encyclopediaRows(entities: readonly LoreEntity[], o: { query?: string; group?: string; until?: Moment | null } = {}): EncyclopediaRow[] {
  const q = normalizeText(o.query ?? '').trim();
  const g = KIND_GROUPS.find((x) => x.id === o.group);
  return entities
    .filter((e) => visibleAt(e, o.until ?? null))
    .filter((e) => !g || g.kinds.includes(e.kind))
    .filter((e) => !q || normalizeText([e.names.display, e.names.original, ...e.names.aliases, ...e.names.search, e.summary].join(' ')).includes(q))
    .map((e) => ({ id: e.id, name: e.names.display, group: GROUP_OF.get(e.kind) ?? e.kind, summary: e.summary }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function encyclopediaEntry(entities: readonly LoreEntity[], id: string, until: Moment | null = null): EncyclopediaEntry | null {
  const e = entities.find((x) => x.id === id);
  if (!e || !visibleAt(e, until)) return null;
  const facts = e.facts.filter((f) => f.visibility === 'public' && (!until || validAt({ from: f.valid.from, to: null }, until))).map((f) => f.text);
  return {
    id: e.id,
    name: e.names.display,
    group: GROUP_OF.get(e.kind) ?? e.kind,
    summary: e.summary,
    aliases: [...(e.names.original && e.names.original !== e.names.display ? [e.names.original] : []), ...e.names.aliases],
    facts,
    sources: e.provenance.sources.map((s) => SOURCE_BY_ID.get(s.sourceId)?.label ?? s.sourceId),
    checked: e.provenance.verification === 'checked',
    confidence: e.provenance.confidence,
    futureNote: e.implementation === 'future-stage' && e.stage ? `Ainda sem efeito no jogo (previsto para a etapa ${e.stage}).` : null,
  };
}
