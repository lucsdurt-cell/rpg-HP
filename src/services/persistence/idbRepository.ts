/**
 * Repositório de campanhas sobre IndexedDB (etapa 5). Este módulo é leve: o Dexie e os serviços de
 * persistência são carregados sob demanda na primeira chamada.
 *
 * Garantias:
 *  - cada campanha guarda a revisão que esta aba leu; a gravação é recusada (`conflict`) se outra
 *    aba gravou antes — nunca há sobrescrita silenciosa;
 *  - gravações da mesma campanha são serializadas (nunca duas transações concorrentes da mesma aba);
 *  - checkpoints automáticos de criação, antes/depois de avanços longos e de período.
 */
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { CampaignSummary } from '@/types/domain';
import { AutoCheckpointRules } from '@/data/rules/memoryRules';
import { safeLocalStorage } from '@/services/storage/safeStorage';
import { LAST_CAMPAIGN_KEY, type AutoCheckpointKind, type CampaignRepository, type OpenResult, type SaveHint } from '@/services/storage/campaignRepository';
import type { WwDatabase } from './db';

const lib = () =>
  Promise.all([import('./database'), import('./campaignDb'), import('./checkpoints'), import('./db'), import('./tabLock')]).then(([database, campaignDb, checkpoints, db, tabLock]) => ({
    database,
    campaignDb,
    checkpoints,
    db,
    tabLock,
  }));

export interface IndexedDbRepository extends CampaignRepository {
  /** Banco aberto (para os serviços de salvamentos, memória e importação). */
  database(): Promise<WwDatabase>;
  /** Atualiza a revisão conhecida (após restaurar, renomear, importar por substituição…). */
  noteRevision(id: string, revision: number): void;
  knownRevision(id: string): number | null;
}

export function createIndexedDbRepository(dbName?: string, storage: Storage | null = safeLocalStorage()): IndexedDbRepository {
  const revisions = new Map<string, number>();
  const queues = new Map<string, Promise<unknown>>();
  const lastPeriod = new Map<string, number>();
  let opSeq = 0;

  const open = async () => {
    const l = await lib();
    return { l, db: await l.database.openDatabase(dbName, storage) };
  };

  /** Serializa operações de escrita por campanha. */
  function serial<T>(id: string, fn: () => Promise<T>): Promise<T> {
    const prev = queues.get(id) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    queues.set(
      id,
      run.catch(() => undefined),
    );
    return run;
  }

  async function periodBase(db: WwDatabase, id: string): Promise<number | null> {
    const cached = lastPeriod.get(id);
    if (cached !== undefined) return cached;
    const cps = await db.checkpoints.where('campaignId').equals(id).toArray();
    const auto = cps.filter((c) => c.kind === 'period' || c.kind === 'creation' || c.kind === 'post-advance');
    const max = auto.length ? Math.max(...auto.map((c) => c.worldMinute)) : null;
    if (max !== null) lastPeriod.set(id, max);
    return max;
  }

  const repo: IndexedDbRepository = {
    persistent: true,
    kind: 'indexeddb',
    async database() {
      return (await open()).db;
    },
    noteRevision(id, revision) {
      revisions.set(id, revision);
    },
    knownRevision(id) {
      return revisions.get(id) ?? null;
    },
    async listCampaigns(): Promise<CampaignSummary[]> {
      const { l, db } = await open();
      const metas = await l.campaignDb.listCampaigns(db);
      return metas.map((m) => ({ id: m.id, name: m.name, protagonistName: m.protagonistName, updatedAt: m.updatedAt }));
    },
    async getCampaign(id) {
      const r = await repo.openCampaign!(id);
      return r.campaign;
    },
    async openCampaign(id): Promise<OpenResult> {
      const { l, db } = await open();
      const res = await l.campaignDb.loadCampaign(db, id);
      if ('error' in res) return { campaign: null, error: res.error, errorKind: res.kind, interrupted: 0, checksumOk: false, readOnlyReason: null };
      revisions.set(id, res.revision);
      lastPeriod.delete(id);
      return {
        campaign: res.record,
        interrupted: res.interrupted.length,
        checksumOk: res.checksumOk,
        readOnlyReason: res.meta.lifecycle === 'archived' ? 'Campanha arquivada: desarquive-a para continuar jogando.' : null,
      };
    },
    saveCampaign(campaign: CampaignRecord, hint: SaveHint = {}) {
      return serial(campaign.id, async () => {
        const { l, db } = await open();
        const expected = revisions.get(campaign.id);
        if (expected === undefined) {
          const exists = await db.campaigns.get(campaign.id);
          if (exists) throw new l.db.PersistenceError('conflict', 'Esta campanha não foi aberta nesta aba; recarregue-a antes de gravar (nada foi sobrescrito).');
          const meta = await l.campaignDb.createCampaign(db, campaign);
          revisions.set(campaign.id, meta.revision);
          try {
            await l.checkpoints.createCheckpoint(db, campaign.id, { kind: 'creation', name: 'Criação da campanha', pinned: true });
            lastPeriod.set(campaign.id, campaign.state.time.clock.now);
          } catch {
            /* o estado já está salvo; a falha do checkpoint aparece no painel de salvamentos */
          }
          l.tabLock.announce({ type: 'saved', campaignId: campaign.id, revision: meta.revision });
          return;
        }
        opSeq += 1;
        const operationId = hint.operationId ?? `save:${expected + 1}:${Date.now().toString(36)}:${opSeq}`;
        const res = await l.campaignDb.saveState(db, campaign, { expectedRevision: expected, operationId, type: hint.type ?? 'save', entries: hint.entries, bodies: hint.bodies });
        revisions.set(campaign.id, res.revision);
        l.tabLock.announce({ type: 'saved', campaignId: campaign.id, revision: res.revision });
        if (hint.periodic !== false) {
          const now = campaign.state.time.clock.now;
          const base = await periodBase(db, campaign.id);
          if (base === null || now - base >= AutoCheckpointRules.periodMinutes) {
            lastPeriod.set(campaign.id, now);
            try {
              await l.checkpoints.createCheckpoint(db, campaign.id, { kind: 'period', name: 'Checkpoint de período' });
            } catch {
              /* idem */
            }
          }
        }
      });
    },
    async deleteCampaign(id) {
      await serial(id, async () => {
        const { l, db } = await open();
        await l.campaignDb.deleteCampaign(db, id);
        revisions.delete(id);
        lastPeriod.delete(id);
        l.tabLock.announce({ type: 'deleted', campaignId: id });
      });
      if (repo.getLastCampaignId() === id) repo.setLastCampaignId(null);
    },
    getLastCampaignId: () => {
      try {
        return storage?.getItem(LAST_CAMPAIGN_KEY) ?? null;
      } catch {
        return null;
      }
    },
    setLastCampaignId: (id) => {
      try {
        if (id) storage?.setItem(LAST_CAMPAIGN_KEY, id);
        else storage?.removeItem(LAST_CAMPAIGN_KEY);
      } catch {
        /* preferência de conveniência: sem armazenamento, apenas não lembra */
      }
    },
    beginOperation(campaignId, op) {
      return serial(campaignId, async () => {
        const { l, db } = await open();
        const meta = await db.campaigns.get(campaignId);
        if (!meta) return;
        await l.campaignDb.recordOperation(db, meta, { id: op.id, type: op.type, state: 'processing', worldMinute: op.worldMinute, result: op.result ?? '' });
      });
    },
    finishOperation(campaignId, id, state, result) {
      return serial(campaignId, async () => {
        const { l, db } = await open();
        const meta = await db.campaigns.get(campaignId);
        const prev = await db.operations.get([campaignId, id]);
        if (!meta || !prev) return;
        await l.campaignDb.recordOperation(db, meta, { id, type: prev.type, state, worldMinute: prev.worldMinute, result, revisionAfter: meta.revision });
      });
    },
    autoCheckpoint(campaignId, kind: AutoCheckpointKind, name) {
      return serial(campaignId, async () => {
        const { l, db } = await open();
        try {
          const cp = await l.checkpoints.createCheckpoint(db, campaignId, { kind, name });
          if (kind !== 'pre-advance') lastPeriod.set(campaignId, cp.worldMinute);
          return true;
        } catch {
          return false;
        }
      });
    },
    async addPlayTime(campaignId, ms) {
      if (!(ms > 0) || !Number.isFinite(ms)) return;
      const { l, db } = await open();
      try {
        await l.campaignDb.updateMeta(db, campaignId, (m) => ({ ...m, playTimeMs: m.playTimeMs + Math.round(ms) }));
      } catch {
        /* campanha excluída entre a sessão e a gravação */
      }
    },
    async acquireLock(campaignId) {
      const { l } = await open();
      return l.tabLock.acquireCampaignLock(campaignId);
    },
    async onExternalChange(fn) {
      const { l } = await open();
      return l.tabLock.onSync(fn);
    },
  };
  return repo;
}
