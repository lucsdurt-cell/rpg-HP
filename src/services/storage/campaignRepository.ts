/**
 * Contrato do repositório de campanhas.
 *
 * ETAPA 5: a implementação padrão é IndexedDB (`services/persistence/idbRepository.ts`), com
 * revisões, checkpoints, diário técnico e memória. A implementação em localStorage das etapas 2–4
 * continua existindo apenas como leitura de compatibilidade (a migração para o IndexedDB acontece
 * na primeira abertura do banco) e para testes de interface antigos.
 *
 * O modo demonstração NUNCA usa este repositório.
 */
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import type { CampaignSummary } from '@/types/domain';
import type { EntryInput } from '@/engine/memory/records';
import type { ChapterBody } from '@/services/validation/memorySchemas';
import { createIndexedDbRepository } from '@/services/persistence/idbRepository';

export type RepositoryKind = 'indexeddb' | 'local' | 'unavailable';

/** Dicas para o diário técnico e checkpoints automáticos. */
export interface SaveHint {
  operationId?: string;
  type?: string;
  /** `false` durante avanços em execução (o checkpoint pós-avanço cobre o período). */
  periodic?: boolean;
  /** Registros de memória gravados na MESMA transação do estado (etapa 6: decisões da narrativa). */
  entries?: EntryInput[];
  /** Corpos integrais de capítulos concluídos (etapa 6). */
  bodies?: Omit<ChapterBody, 'campaignId'>[];
}

export interface OpenResult {
  campaign: CampaignRecord | null;
  error?: string;
  errorKind?: 'not-found' | 'schema' | 'checksum' | 'unavailable';
  /** Operações deixadas em processamento (aba fechada) e marcadas como interrompidas. */
  interrupted: number;
  checksumOk: boolean;
  readOnlyReason: string | null;
}

export type AutoCheckpointKind = 'pre-advance' | 'post-advance' | 'period';

export type ExternalChange = { type: 'saved'; campaignId: string; revision: number } | { type: 'deleted'; campaignId: string };

export interface CampaignRepository {
  readonly persistent: boolean;
  readonly kind: RepositoryKind;
  listCampaigns(): Promise<CampaignSummary[]>;
  getCampaign(id: string): Promise<CampaignRecord | null>;
  /** Abertura com diagnóstico (repositórios com integridade). */
  openCampaign?(id: string): Promise<OpenResult>;
  saveCampaign(campaign: CampaignRecord, hint?: SaveHint): Promise<void>;
  deleteCampaign(id: string): Promise<void>;
  getLastCampaignId(): string | null;
  setLastCampaignId(id: string | null): void;
  beginOperation?(campaignId: string, op: { id: string; type: string; worldMinute: number; result?: string }): Promise<void>;
  finishOperation?(campaignId: string, id: string, state: 'committed' | 'cancelled' | 'interrupted', result: string): Promise<void>;
  autoCheckpoint?(campaignId: string, kind: AutoCheckpointKind, name: string): Promise<boolean>;
  addPlayTime?(campaignId: string, ms: number): Promise<void>;
  acquireLock?(campaignId: string): Promise<{ mode: 'writer' | 'reader' | 'unsupported'; release: () => void }>;
  onExternalChange?(fn: (msg: ExternalChange) => void): Promise<() => void>;
}

/** Repositório indisponível (sem armazenamento): lista vazia e gravação recusada. */
export const unavailableCampaignRepository: CampaignRepository = {
  persistent: false,
  kind: 'unavailable',
  async listCampaigns() {
    return [];
  },
  async getCampaign() {
    return null;
  },
  async saveCampaign() {
    throw new Error('Armazenamento local indisponível neste navegador: a campanha não pôde ser salva.');
  },
  async deleteCampaign() {},
  getLastCampaignId: () => null,
  setLastCampaignId: () => {},
};

export const CAMPAIGN_KEY_PREFIX = 'wwrpg:campaign:';
export const CAMPAIGN_INDEX_KEY = 'wwrpg:campaigns';
export const LAST_CAMPAIGN_KEY = 'wwrpg:last-campaign';
/** Cópia do salvamento original antes de uma migração. */
export const BACKUP_PREFIX = 'wwrpg:campaign-backup:';

const toSummary = (c: CampaignRecord): CampaignSummary => ({
  id: c.id,
  name: c.name,
  protagonistName: [c.state.protagonist.identity.firstName, c.state.protagonist.identity.lastName].filter(Boolean).join(' '),
  updatedAt: c.updatedAt,
});

export function createLocalCampaignRepository(storage: Storage): CampaignRepository {
  const readIndex = (): CampaignSummary[] => {
    try {
      const raw = storage.getItem(CAMPAIGN_INDEX_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? (parsed as CampaignSummary[]).filter((s) => typeof s?.id === 'string') : [];
    } catch {
      return [];
    }
  };
  const writeIndex = (list: CampaignSummary[]) => storage.setItem(CAMPAIGN_INDEX_KEY, JSON.stringify(list));

  return {
    persistent: true,
    kind: 'local',
    async listCampaigns() {
      return readIndex().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    async getCampaign(id) {
      try {
        const raw = storage.getItem(CAMPAIGN_KEY_PREFIX + id);
        if (!raw) return null;
        const env = JSON.parse(raw) as { version?: unknown; data?: unknown };
        if (env.version === CAMPAIGN_SCHEMA_VERSION) {
          const parsed = campaignSchema.safeParse(env.data);
          return parsed.success ? parsed.data : null;
        }
        // Versões antigas: migração carregada sob demanda (fora do pacote inicial).
        const { migrateCampaignEnvelope } = await import('./campaignMigrations');
        const result = migrateCampaignEnvelope(env.version, env.data);
        if (!result.campaign) return null;
        if (result.migratedFrom !== null) {
          // Guarda o original antes de gravar a versão migrada (nunca perde o salvamento antigo).
          storage.setItem(`${BACKUP_PREFIX}v${result.migratedFrom}:${id}`, raw);
          storage.setItem(
            CAMPAIGN_KEY_PREFIX + id,
            JSON.stringify({ version: CAMPAIGN_SCHEMA_VERSION, savedAt: new Date().toISOString(), data: result.campaign }),
          );
        }
        return result.campaign;
      } catch {
        return null;
      }
    },
    async saveCampaign(campaign) {
      const data = campaignSchema.parse(campaign);
      storage.setItem(
        CAMPAIGN_KEY_PREFIX + data.id,
        JSON.stringify({ version: CAMPAIGN_SCHEMA_VERSION, savedAt: new Date().toISOString(), data }),
      );
      writeIndex([...readIndex().filter((s) => s.id !== data.id), toSummary(data)]);
    },
    async deleteCampaign(id) {
      storage.removeItem(CAMPAIGN_KEY_PREFIX + id);
      writeIndex(readIndex().filter((s) => s.id !== id));
      if (storage.getItem(LAST_CAMPAIGN_KEY) === id) storage.removeItem(LAST_CAMPAIGN_KEY);
    },
    getLastCampaignId: () => {
      try {
        return storage.getItem(LAST_CAMPAIGN_KEY);
      } catch {
        return null;
      }
    },
    setLastCampaignId: (id) => {
      if (id) storage.setItem(LAST_CAMPAIGN_KEY, id);
      else storage.removeItem(LAST_CAMPAIGN_KEY);
    },
  };
}

function indexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

/** Padrão: IndexedDB. Sem IndexedDB, nada é salvo — e a interface diz isso (sem fingir). */
function defaultRepository(): CampaignRepository {
  return indexedDbAvailable() ? createIndexedDbRepository() : unavailableCampaignRepository;
}

let activeRepository: CampaignRepository | null = null;

export const getCampaignRepository = (): CampaignRepository => (activeRepository ??= defaultRepository());

/** Permite injeção em testes (ex.: IndexedDB simulado com nome exclusivo). */
export function setCampaignRepository(repo: CampaignRepository): void {
  activeRepository = repo;
}
