/**
 * Migrações de campanha (mínimas; o sistema completo chega na etapa 5). Encadeadas:
 * v1 (etapa 2) → v2 (etapa 3): cria o estado mecânico do protagonista a partir dos valores
 * iniciais registrados na criação (nada é inventado: sem conhecimento, experiência ou
 * histórico anterior) e converte o status de efeitos dos talentos.
 * v2 (etapa 3) → v3 (etapa 4): cria o estado temporal — relógio na data atual do mundo (8h),
 * necessidades básicas automáticas e nada mais (sem rotinas, compromissos ou histórico
 * inventados). O estado mecânico é preservado integralmente.
 * v3 → v4 (etapa 7.2): estado narrativo 1 → 2 (ver `narrativeMigration.ts`).
 */
import { talentEffectsStatus } from '@/engine/creation/buildCampaign';
import { createProtagonistMechanics } from '@/engine/mechanics/factory';
import { createCampaignTime } from '@/engine/time/campaignTime';
import { migrateNarrativeV1 } from './narrativeMigration';
import { CAMPAIGN_SCHEMA_VERSION, campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);

function v1ToV2(data: Json): Json {
  const state = isObj(data.state) ? data.state : {};
  const protagonist = isObj(state.protagonist) ? state.protagonist : {};
  const talents = Array.isArray(protagonist.talents) ? protagonist.talents : [];
  const migratedTalents = talents.map((t) => {
    if (!isObj(t)) return t;
    const status =
      t.effectsStatus === 'pending-validation' || t.source === 'custom' ? 'pending-validation' : talentEffectsStatus(String(t.definitionId ?? ''));
    return { ...t, effectsStatus: status };
  });
  const p2 = { ...protagonist, schemaVersion: 2, talents: migratedTalents };
  const draft = { ...data, schemaVersion: 2, state: { ...state, protagonist: p2 } } as Json;
  // Cria o estado mecânico com o mesmo construtor usado por campanhas novas.
  const world = isObj(data.world) ? data.world : {};
  const settings = isObj(data.settings) ? data.settings : {};
  const mechanics = createProtagonistMechanics(
    p2 as unknown as CampaignRecord['state']['protagonist'],
    settings.rules as CampaignRecord['settings']['rules'],
    String(data.seed ?? 'SEED'),
    (world.currentDate as CampaignRecord['world']['currentDate']) ?? null,
  );
  return { ...draft, state: { ...(draft.state as Json), mechanics } };
}

function v2ToV3(data: Json): Json {
  const state = isObj(data.state) ? data.state : {};
  const protagonist = isObj(state.protagonist) ? state.protagonist : {};
  const world = isObj(data.world) ? data.world : {};
  const p3 = { ...protagonist, schemaVersion: 3 };
  const current = (world.currentDate ?? world.startDate) as CampaignRecord['world']['currentDate'];
  const time = createCampaignTime(p3 as unknown as CampaignRecord['state']['protagonist'], current);
  return { ...data, schemaVersion: 3, state: { ...state, protagonist: p3, time } };
}

/**
 * v3 (etapas 4–7.1) → v4 (etapa 7.2): só o estado narrativo muda de formato (capítulos com partes
 * e sagas, preferências de leitura e ritmo). Mecânica, tempo e memória ficam idênticos.
 */
function v3ToV4(data: Json): Json {
  const state = isObj(data.state) ? data.state : {};
  const protagonist = isObj(state.protagonist) ? state.protagonist : {};
  const next: Json = { ...state, protagonist: { ...protagonist, schemaVersion: 4 } };
  if (state.narrative !== undefined) next.narrative = migrateNarrativeV1(state.narrative);
  return { ...data, schemaVersion: 4, state: next };
}

const STEPS: Record<number, (d: Json) => Json> = { 1: v1ToV2, 2: v2ToV3, 3: v3ToV4 };

export interface MigrationResult {
  campaign: CampaignRecord | null;
  migratedFrom: number | null;
  error?: string;
}

/** Recebe o envelope salvo e devolve a campanha na versão atual (ou null, sem alterar o original). */
export function migrateCampaignEnvelope(version: unknown, data: unknown): MigrationResult {
  if (version === CAMPAIGN_SCHEMA_VERSION) {
    const parsed = campaignSchema.safeParse(data);
    return parsed.success ? { campaign: parsed.data, migratedFrom: null } : { campaign: null, migratedFrom: null, error: parsed.error.issues[0]?.message };
  }
  if (typeof version === 'number' && Number.isInteger(version) && version >= 1 && version < CAMPAIGN_SCHEMA_VERSION && isObj(data)) {
    try {
      let current: Json = data;
      for (let v = version; v < CAMPAIGN_SCHEMA_VERSION; v++) {
        const step = STEPS[v];
        if (!step) return { campaign: null, migratedFrom: version, error: `Sem migração a partir da versão ${v}.` };
        current = step(current);
      }
      const parsed = campaignSchema.safeParse(current);
      return parsed.success
        ? { campaign: parsed.data, migratedFrom: version }
        : { campaign: null, migratedFrom: version, error: `${parsed.error.issues[0]?.path.join('.')}: ${parsed.error.issues[0]?.message}` };
    } catch (e) {
      return { campaign: null, migratedFrom: version, error: e instanceof Error ? e.message : 'erro desconhecido' };
    }
  }
  return { campaign: null, migratedFrom: null, error: 'Versão de campanha desconhecida (futura ou corrompida).' };
}
