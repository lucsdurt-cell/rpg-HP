/**
 * Visibilidade e separação de contextos (§90–§92). Regra pura: dado um registro e um observador,
 * decide se o observador vê tudo, só o título público ou nada. Nunca revela segredos por pesquisa.
 */
import type { MemoryEntry } from '@/services/validation/memorySchemas';

export type ViewerRole = 'player' | 'protagonist' | 'npc' | 'narrator' | 'admin';
/** Imersão do jogador (§92), derivada de `settings.rules.spoilers`. */
export type SpoilerMode = 'immersion' | 'canon-allowed' | 'full';

export interface Viewer {
  role: ViewerRole;
  /** Personagem que observa (protagonista ou NPC). */
  characterId: string;
  protagonistId: string;
  spoilers: SpoilerMode;
}

export type Access = 'full' | 'partial' | 'none';

export const spoilerModeFrom = (setting: string): SpoilerMode =>
  setting === 'full' ? 'full' : setting === 'public-only' ? 'canon-allowed' : 'immersion';

export function playerViewer(protagonistId: string, spoilers: SpoilerMode): Viewer {
  return { role: 'player', characterId: protagonistId, protagonistId, spoilers };
}

const ownerOf = (e: MemoryEntry): string | null => {
  switch (e.data.kind) {
    case 'memory':
    case 'objective':
      return e.data.ownerId;
    case 'knowledge':
      return e.data.holderId;
    default:
      return null;
  }
};

export function accessOf(e: MemoryEntry, v: Viewer): Access {
  if (v.role === 'admin') return 'full';
  const level = e.visibility.level;
  if (level === 'admin') return 'none';
  if (v.role === 'narrator') return 'full';

  const isPlayerSide = v.role === 'player' || v.role === 'protagonist';
  const self = isPlayerSide ? v.protagonistId : v.characterId;
  const knows = e.visibility.knownBy.includes(self);
  const owner = ownerOf(e);

  // Anotações externas do jogador nunca chegam a personagens (§72); o protagonista não "sabe" delas.
  if (e.data.kind === 'journal' && e.data.entryKind === 'player-note') return v.role === 'player' ? 'full' : 'none';
  // Lembranças e conhecimento pertencem ao dono: outro personagem só vê se estiver em `knownBy`.
  if (owner && owner !== self && !knows && level !== 'public') return 'none';

  switch (level) {
    case 'public':
      return 'full';
    case 'protagonist':
      return isPlayerSide || knows ? 'full' : 'none';
    case 'specific':
      return knows ? 'full' : v.role === 'player' && v.spoilers === 'full' ? 'full' : 'none';
    case 'partial':
      return knows ? 'full' : v.role === 'player' && v.spoilers === 'full' ? 'full' : e.visibility.publicTitle ? 'partial' : 'none';
    case 'private':
      return owner === self || (owner === null && knows) ? 'full' : 'none';
    case 'secret':
      return knows ? 'full' : 'none';
    default:
      return 'none';
  }
}

/** Visão segura de um registro: com acesso parcial, só o título público e nada do conteúdo. */
export interface VisibleEntry {
  entry: MemoryEntry;
  access: Exclude<Access, 'none'>;
  title: string;
  text: string;
}

export function visibleView(e: MemoryEntry, v: Viewer): VisibleEntry | null {
  const access = accessOf(e, v);
  if (access === 'none') return null;
  if (access === 'partial') return { entry: e, access, title: e.visibility.publicTitle, text: '' };
  return { entry: e, access, title: e.title, text: e.text };
}

/** Texto pesquisável autorizado (o índice guarda tudo; a correspondência é refeita aqui). */
export function searchableText(e: MemoryEntry, access: Exclude<Access, 'none'>): string {
  if (access === 'partial') return e.visibility.publicTitle;
  const d = e.data;
  const extra =
    d.kind === 'promise' ? `${d.content} ${d.context} ${d.conditions}`
    : d.kind === 'journal' ? d.body
    : d.kind === 'decision' ? `${d.situation} ${d.customAction} ${d.result} ${d.options.map((o) => o.label).join(' ')}`
    : d.kind === 'person' ? `${d.knownName} ${d.aliases.join(' ')} ${d.knownInfo.join(' ')}`
    : d.kind === 'fact' ? `${d.property} ${String(d.value)}`
    : d.kind === 'consequence' ? d.condition
    : '';
  return `${e.title} ${e.text} ${e.tags.join(' ')} ${e.location} ${extra}`;
}
