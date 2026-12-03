/**
 * Metadados resumidos e política de salvamento derivados do estado confirmado (§9, §18, §24, §100).
 * Os cartões de campanha usam só estes metadados — nunca carregam a campanha inteira.
 */
import { APP_VERSION } from '@/app/meta';
import { findEra } from '@/data/creation/eras';
import { RetentionDefaults } from '@/data/rules/memoryRules';
import { campaignTopBar } from '@/engine/creation/campaignView';
import { fullName } from '@/engine/creation/introChapter';
import { consolidatedTotal } from '@/engine/mechanics/attributes';
import { engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { CAMPAIGN_SCHEMA_VERSION, type CampaignRecord } from '@/services/validation/creationSchemas';
import { MEMORY_SCHEMA_VERSION } from '@/services/validation/memorySchemas';
import { CANON_DATA_VERSION, type CampaignMeta, type SavePolicy, type SaveVersions } from '@/services/validation/persistenceSchemas';

export function versionsOf(c: CampaignRecord): SaveVersions {
  return { app: APP_VERSION, schema: CAMPAIGN_SCHEMA_VERSION, rules: c.rulesVersion, memory: MEMORY_SCHEMA_VERSION, canon: CANON_DATA_VERSION };
}

/** Política a partir da regra "Salvamento" escolhida na criação (§18). */
export function policyFromRules(saving: string): SavePolicy {
  switch (saving) {
    case 'checkpoints':
      return { mode: 'restricted', manualSaves: true, restoreLimit: 5, restoresUsed: 0, branches: true, retention: { ...RetentionDefaults.restricted } };
    case 'permanent':
      // Hardcore: estado principal contínuo. Backups técnicos continuam existindo para corrupção.
      return { mode: 'hardcore', manualSaves: false, restoreLimit: 0, restoresUsed: 0, branches: false, retention: { ...RetentionDefaults.hardcore } };
    case 'custom':
      return { mode: 'custom', manualSaves: true, restoreLimit: null, restoresUsed: 0, branches: true, retention: { ...RetentionDefaults.free } };
    default:
      return { mode: 'free', manualSaves: true, restoreLimit: null, restoresUsed: 0, branches: true, retention: { ...RetentionDefaults.free } };
  }
}

export interface MetaSummary {
  protagonistName: string;
  portrait: CampaignMeta['portrait'];
  house: string | null;
  eraLabel: string;
  startDate: CampaignMeta['startDate'];
  currentDate: CampaignMeta['currentDate'];
  age: number | null;
  rank: string;
  attributeTotal: number;
  location: string;
}

export function summaryOf(c: CampaignRecord): MetaSummary {
  const top = campaignTopBar(c);
  const era = findEra(c.settings.eraId);
  return {
    protagonistName: fullName(c),
    portrait: { kind: c.state.protagonist.portrait.kind, presetId: c.state.protagonist.portrait.presetId, uploadKey: c.state.protagonist.portrait.uploadKey },
    house: c.state.protagonist.education.assignedHouse,
    eraLabel: c.settings.customEraLabel || era?.label || c.settings.eraId,
    startDate: c.world.startDate,
    currentDate: c.world.currentDate,
    age: top.age,
    rank: top.rank ?? '—',
    attributeTotal: Math.round(consolidatedTotal(engineCharacterFromCampaign(c))),
    location: top.location ?? '',
  };
}

export function newMeta(c: CampaignRecord, nowIso: string, sizeBytes: number): CampaignMeta {
  const s = summaryOf(c);
  return {
    id: c.id,
    name: c.name,
    lifecycle: 'active',
    ended: 'no',
    protagonistId: c.protagonistId,
    protagonistName: s.protagonistName,
    portrait: s.portrait,
    house: s.house,
    eraLabel: s.eraLabel,
    startDate: s.startDate,
    currentDate: s.currentDate,
    age: s.age,
    rank: s.rank,
    attributeTotal: s.attributeTotal,
    createdAt: c.createdAt,
    updatedAt: nowIso,
    lastSavedAt: nowIso,
    playTimeMs: 0,
    chapters: 0,
    versions: versionsOf(c),
    integrity: { status: 'ok', checkedAt: nowIso, summary: 'Sem problemas conhecidos.' },
    revision: 0,
    memorySeq: 0,
    policy: policyFromRules(c.settings.rules.saving),
    branch: null,
    sizeBytes,
  };
}

export function refreshMeta(m: CampaignMeta, c: CampaignRecord, nowIso: string, sizeBytes: number): CampaignMeta {
  const s = summaryOf(c);
  return {
    ...m,
    name: c.name,
    protagonistName: s.protagonistName,
    portrait: s.portrait,
    house: s.house,
    eraLabel: s.eraLabel,
    currentDate: s.currentDate,
    age: s.age,
    rank: s.rank,
    attributeTotal: s.attributeTotal,
    updatedAt: nowIso,
    lastSavedAt: nowIso,
    versions: versionsOf(c),
    sizeBytes,
  };
}
