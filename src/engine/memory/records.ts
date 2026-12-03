/**
 * Fábrica e índice dos registros de memória. Os índices são derivados (reconstruíveis) e guardados
 * ao lado do registro no banco com o id da campanha como prefixo — o isolamento entre campanhas vale
 * também para a pesquisa.
 */
import {
  MEMORY_SCHEMA_VERSION,
  memoryEntrySchema,
  type EntryData,
  type EntryKind,
  type Importance,
  type MemoryEntry,
  type MemoryVisibility,
  type RecordRef,
} from '@/services/validation/memorySchemas';
import { normalizeText, tokenize } from './normalize';
import { searchableText } from './visibility';

export interface EntryInput<D extends EntryData = EntryData> {
  id: string;
  at: number | null;
  title: string;
  text?: string;
  importance?: Importance;
  pinned?: boolean;
  visibility?: Partial<MemoryVisibility>;
  entities?: string[];
  tags?: string[];
  location?: string;
  source?: MemoryEntry['source'];
  refs?: RecordRef[];
  data: D;
}

export const PUBLIC: MemoryVisibility = { level: 'public', knownBy: [], publicTitle: '' };

export function makeEntry(campaignId: string, input: EntryInput, seq: number, nowIso: string): MemoryEntry {
  const entry: MemoryEntry = {
    campaignId,
    id: input.id,
    kind: input.data.kind as EntryKind,
    schemaVersion: MEMORY_SCHEMA_VERSION,
    at: input.at,
    createdAt: nowIso,
    updatedAt: nowIso,
    title: input.title.slice(0, 200),
    text: (input.text ?? '').slice(0, 4000),
    importance: input.importance ?? 'common',
    pinned: input.pinned ?? false,
    visibility: { ...PUBLIC, ...input.visibility },
    entities: [...new Set(input.entities ?? [])],
    tags: [...new Set((input.tags ?? []).map((t) => t.trim()).filter(Boolean))],
    location: input.location ?? '',
    source: input.source ?? { kind: 'system', ref: '' },
    refs: input.refs ?? [],
    seq,
    rev: 1,
    data: input.data,
  };
  return memoryEntrySchema.parse(entry);
}

/** Campos indexados (multiEntry) com prefixo da campanha. */
export interface EntryIndex {
  _terms: string[];
  _ents: string[];
  _tags: string[];
}

export function indexOf(e: MemoryEntry): EntryIndex {
  const p = `${e.campaignId}|`;
  const ents = new Set(e.entities);
  const d = e.data;
  if (d.kind === 'memory' || d.kind === 'objective') ents.add(d.ownerId);
  if (d.kind === 'knowledge') ents.add(d.holderId);
  if (d.kind === 'promise') [d.authorId, d.recipientId, ...d.witnesses].forEach((x) => ents.add(x));
  if (d.kind === 'fact') ents.add(d.entityId);
  if (d.kind === 'person') ents.add(d.characterId);
  if (d.kind === 'relationship-event') [d.aId, d.bId].forEach((x) => ents.add(x));
  return {
    _terms: tokenize(searchableText(e, 'full')).map((x) => p + x),
    _ents: [...ents].map((x) => p + x),
    _tags: e.tags.map((x) => p + normalizeText(x)),
  };
}

export const stripIndex = <T extends MemoryEntry>(row: T & Partial<EntryIndex>): MemoryEntry => {
  const { _terms: _a, _ents: _b, _tags: _c, ...rest } = row;
  void _a; void _b; void _c;
  return rest as MemoryEntry;
};
