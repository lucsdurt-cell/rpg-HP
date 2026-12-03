/**
 * Migração de armazenamento (etapas 2–4 → 5): campanhas que estavam no localStorage passam para o
 * IndexedDB. Para cada uma: lê o envelope, migra o esquema se preciso (v1/v2 → v3), guarda o JSON
 * original como anexo, grava a campanha, registra a migração e só então remove a cópia do
 * localStorage. Falhas deixam o original intacto e ficam registradas para o modo de recuperação.
 */
import { CAMPAIGN_KEY_PREFIX, CAMPAIGN_INDEX_KEY, BACKUP_PREFIX } from '@/services/storage/campaignRepository';
import { CAMPAIGN_SCHEMA_VERSION } from '@/services/validation/creationSchemas';
import type { WwDatabase } from './db';
import { createCampaign, nowIso } from './campaignDb';

export interface LegacyResult {
  migrated: string[];
  failed: { key: string; message: string }[];
}

export const LEGACY_DONE_KEY = 'legacy-localstorage-v1';

export async function migrateLegacyStorage(db: WwDatabase, storage: Storage | null): Promise<LegacyResult> {
  const out: LegacyResult = { migrated: [], failed: [] };
  if (!storage) return out;
  const keys: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(CAMPAIGN_KEY_PREFIX)) keys.push(k);
  }
  if (keys.length === 0) return out;
  const { migrateCampaignEnvelope } = await import('@/services/storage/campaignMigrations');
  for (const key of keys) {
    const raw = storage.getItem(key);
    if (!raw) continue;
    const iso = nowIso();
    const id = key.slice(CAMPAIGN_KEY_PREFIX.length);
    try {
      if (await db.campaigns.get(id)) {
        // Já migrada antes (ex.: aba fechada no meio): só remove a cópia antiga.
        storage.removeItem(key);
        continue;
      }
      const env = JSON.parse(raw) as { version?: unknown; data?: unknown };
      const res = migrateCampaignEnvelope(env.version, env.data);
      if (!res.campaign) throw new Error(res.error ?? 'Formato não reconhecido.');
      await createCampaign(db, res.campaign);
      await db.attachments.put({ campaignId: id, id: `legacy-original-${iso}`, type: 'application/json', blob: new Blob([raw], { type: 'application/json' }) });
      await db.migrations.put({ id: `mig:${id}:storage:${iso}`, campaignId: id, kind: 'storage-move', from: `localStorage v${String(env.version)}`, to: `IndexedDB v${CAMPAIGN_SCHEMA_VERSION}`, at: iso, status: 'done', backupId: null, message: res.migratedFrom !== null ? `Esquema migrado de ${res.migratedFrom} para ${CAMPAIGN_SCHEMA_VERSION}.` : 'Esquema já atual.' });
      storage.removeItem(key);
      out.migrated.push(id);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'erro desconhecido';
      out.failed.push({ key, message });
      try {
        await db.migrations.put({ id: `mig:${id}:storage:${iso}`, campaignId: id.replace(/[^a-z0-9-]/gi, '-').slice(0, 64) || 'desconhecida', kind: 'storage-move', from: 'localStorage', to: 'IndexedDB', at: iso, status: 'failed', backupId: null, message: message.slice(0, 400) });
      } catch {
        /* registro opcional */
      }
    }
  }
  // Índice antigo: mantém só as entradas que continuam no localStorage (falhas).
  try {
    const remaining = keys.filter((k) => storage.getItem(k) !== null).map((k) => k.slice(CAMPAIGN_KEY_PREFIX.length));
    if (remaining.length === 0) storage.removeItem(CAMPAIGN_INDEX_KEY);
    void BACKUP_PREFIX;
  } catch {
    /* ignore */
  }
  await db.kv.put({ key: LEGACY_DONE_KEY, value: nowIso() });
  return out;
}

/** Salvamentos antigos que não puderam ser migrados (continuam no localStorage). */
export function pendingLegacyKeys(storage: Storage | null): string[] {
  if (!storage) return [];
  const out: string[] = [];
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i);
    if (k && k.startsWith(CAMPAIGN_KEY_PREFIX)) out.push(k);
  }
  return out;
}
