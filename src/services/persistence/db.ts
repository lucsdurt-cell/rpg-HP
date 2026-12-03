/**
 * Banco local IndexedDB (Dexie) — etapa 5. Tudo é por campanha: as chaves primárias são compostas
 * `[campaignId+id]` e os índices de pesquisa levam o id da campanha como prefixo, então uma campanha
 * nunca enxerga registros de outra.
 *
 * Tabelas (nomes conceituais da especificação → tabela):
 *  - Campaigns, SaveMetadata ............ campaigns (metadados resumidos, política, versões, integridade)
 *  - CampaignStates, Characters, CharacterStates, Routines, Projects, ScheduledEvents,
 *    ProgressionRecords ................. states (estado confirmado único, validado pelo motor)
 *  - Checkpoints (+ backups) ............ checkpoints (cabeçalho leve) + checkpointBlobs (conteúdo)
 *  - CharacterMemories, CharacterKnowledge, WorldFacts, HistoricalEvents, Decisions, Consequences,
 *    Promises, JournalEntries, Chapters, PeriodSummaries, Relationships (eventos), MemoryIndex
 *    ..................................... entries (casca comum + `data` por tipo + índices)
 *  - Chapters (texto integral) .......... bodies (carregado só ao abrir)
 *  - histórico de alterações ............ changes
 *  - OperationJournal ................... operations
 *  - MigrationRecords ................... migrations
 *  - Attachments ........................ attachments
 *  - Commitments → agenda da etapa 4 (state.time.appointments), sem duplicação.
 */
import Dexie, { type Table } from 'dexie';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ChangeRecord, ChapterBody, MemoryEntry } from '@/services/validation/memorySchemas';
import type { CampaignMeta, Checkpoint, MigrationRecord, OperationRecord } from '@/services/validation/persistenceSchemas';
import type { EntryIndex } from '@/engine/memory/records';

export interface StateRow {
  campaignId: string;
  revision: number;
  savedAt: string;
  checksum: string;
  data: CampaignRecord;
}

export interface CheckpointBlob {
  campaignId: string;
  id: string;
  /** JSON (texto) ou gzip (bytes). */
  payload: string | Uint8Array;
}

export interface AttachmentRow {
  campaignId: string;
  id: string;
  type: string;
  blob: Blob;
}

export type EntryRow = MemoryEntry & EntryIndex;

export const DEFAULT_DB_NAME = 'wwrpg';

export class WwDatabase extends Dexie {
  campaigns!: Table<CampaignMeta, string>;
  states!: Table<StateRow, string>;
  checkpoints!: Table<Checkpoint, [string, string]>;
  checkpointBlobs!: Table<CheckpointBlob, [string, string]>;
  entries!: Table<EntryRow, [string, string]>;
  bodies!: Table<ChapterBody, [string, string]>;
  changes!: Table<ChangeRecord, [string, string]>;
  operations!: Table<OperationRecord, [string, string]>;
  migrations!: Table<MigrationRecord, string>;
  attachments!: Table<AttachmentRow, [string, string]>;
  kv!: Table<{ key: string; value: string }, string>;

  constructor(name = DEFAULT_DB_NAME) {
    super(name);
    this.version(1).stores({
      campaigns: 'id, lifecycle, updatedAt',
      states: 'campaignId',
      checkpoints: '[campaignId+id], campaignId, [campaignId+createdAt], kind',
      checkpointBlobs: '[campaignId+id], campaignId',
      entries: '[campaignId+id], campaignId, [campaignId+kind], [campaignId+at], [campaignId+kind+at], [campaignId+seq], *_terms, *_ents, *_tags',
      bodies: '[campaignId+id], campaignId',
      changes: '[campaignId+id], campaignId, [campaignId+targetId], [campaignId+seq]',
      operations: '[campaignId+id], campaignId, [campaignId+state], [campaignId+idempotencyKey]',
      migrations: 'id, campaignId',
      attachments: '[campaignId+id], campaignId',
      kv: 'key',
    });
  }
}

/** Tabelas que pertencem a uma campanha (exclusão, cópia e checkpoints usam esta lista). */
export const CAMPAIGN_TABLES = ['states', 'checkpoints', 'checkpointBlobs', 'entries', 'bodies', 'changes', 'operations', 'attachments'] as const;

export class PersistenceError extends Error {
  constructor(
    public readonly code: 'conflict' | 'quota' | 'unavailable' | 'not-found' | 'invalid' | 'policy' | 'write-failed' | 'readonly',
    message: string,
  ) {
    super(message);
  }
}

/** Traduz falhas do IndexedDB para mensagens honestas (§37). */
export function asPersistenceError(e: unknown): PersistenceError {
  if (e instanceof PersistenceError) return e;
  const name = (e as { name?: string; inner?: { name?: string } } | null)?.name ?? '';
  const inner = (e as { inner?: { name?: string } } | null)?.inner?.name ?? '';
  if (name === 'QuotaExceededError' || inner === 'QuotaExceededError')
    return new PersistenceError('quota', 'Espaço de armazenamento insuficiente: o progresso não foi salvo. Libere espaço (backups/checkpoints) ou exporte a campanha.');
  if (name === 'MissingAPIError' || name === 'InvalidStateError' || name === 'OpenFailedError')
    return new PersistenceError('unavailable', 'O armazenamento local (IndexedDB) não está disponível neste navegador ou modo de navegação.');
  return new PersistenceError('write-failed', `Falha ao gravar no armazenamento local: ${e instanceof Error ? e.message : String(e)}`);
}
