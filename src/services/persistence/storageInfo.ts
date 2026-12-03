/**
 * Limites e uso do armazenamento (§37–§38). Valores do navegador são estimativas e podem não
 * existir; nada aqui promete que o navegador nunca apagará dados.
 */
import type { WwDatabase } from './db';

export interface StorageReport {
  estimate: { usage: number; quota: number } | null;
  persisted: boolean | null;
  campaigns: number;
  archived: number;
  perCampaign: { id: string; name: string; stateBytes: number; checkpointBytes: number; checkpoints: number; backups: number; pinned: number; entries: number; attachments: number }[];
}

export async function storageEstimate(): Promise<StorageReport['estimate']> {
  try {
    const est = await navigator.storage?.estimate?.();
    return est && typeof est.usage === 'number' && typeof est.quota === 'number' ? { usage: est.usage, quota: est.quota } : null;
  } catch {
    return null;
  }
}

export async function isPersisted(): Promise<boolean | null> {
  try {
    return typeof navigator.storage?.persisted === 'function' ? await navigator.storage.persisted() : null;
  } catch {
    return null;
  }
}

/** Pede armazenamento persistente (o navegador pode recusar ou decidir sozinho). */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    return typeof navigator.storage?.persist === 'function' ? await navigator.storage.persist() : null;
  } catch {
    return null;
  }
}

export async function storageReport(db: WwDatabase): Promise<StorageReport> {
  const metas = await db.campaigns.toArray();
  const perCampaign: StorageReport['perCampaign'] = [];
  for (const m of metas) {
    const cps = await db.checkpoints.where('campaignId').equals(m.id).toArray();
    perCampaign.push({
      id: m.id,
      name: m.name,
      stateBytes: m.sizeBytes,
      checkpointBytes: cps.reduce((n, c) => n + c.sizeBytes, 0),
      checkpoints: cps.filter((c) => !['pre-restore', 'pre-migration', 'pre-import', 'pre-delete'].includes(c.kind)).length,
      backups: cps.filter((c) => ['pre-restore', 'pre-migration', 'pre-import', 'pre-delete'].includes(c.kind)).length,
      pinned: cps.filter((c) => c.pinned).length,
      entries: await db.entries.where('campaignId').equals(m.id).count(),
      attachments: await db.attachments.where('campaignId').equals(m.id).count(),
    });
  }
  return {
    estimate: await storageEstimate(),
    persisted: await isPersisted(),
    campaigns: metas.filter((m) => m.lifecycle !== 'archived').length,
    archived: metas.filter((m) => m.lifecycle === 'archived').length,
    perCampaign,
  };
}

export { formatBytes } from '@/engine/memory/presentation';
