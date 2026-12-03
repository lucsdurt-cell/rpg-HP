/**
 * Etapa 7.2H — migração do estado narrativo 1 → 2 (campanha v3 → v4). Personagens fictícios.
 * Garante: nada mecânico, temporal ou de memória muda; preferências antigas viram equivalentes;
 * capítulos ganham campos novos vazios; o IndexedDB migra ao abrir guardando o original.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { startNarrative } from '@/engine/narrative/turn';
import { WwDatabase } from '@/services/persistence/db';
import { createCampaign, loadCampaign } from '@/services/persistence/campaignDb';
import { migrateCampaignEnvelope } from '@/services/storage/campaignMigrations';
import { CAMPAIGN_SCHEMA_VERSION, type CampaignRecord } from '@/services/validation/creationSchemas';
import { campaignFixture } from './timeHelpers';

type Json = Record<string, unknown>;

/** Reconstrói o formato salvo pela etapa 6/7.1 (campanha v3, narrativa v1). */
function legacyV3(lengthV1 = 'extensive', collapseReports = true): Json {
  const c0 = campaignFixture('MIG-72');
  const c: CampaignRecord = { ...c0, state: { ...c0.state, narrative: startNarrative(c0, 1) } };
  const raw = JSON.parse(JSON.stringify(c)) as Json;
  const state = raw.state as Json;
  const n = state.narrative as Json;
  const prefs = n.prefs as Json;
  for (const k of ['mode', 'showDuration', 'showRewards', 'showChance', 'autoMinorActions', 'autoContinue', 'stopOnDecision', 'stopOnCritical', 'reports', 'streaming']) delete prefs[k];
  Object.assign(prefs, { length: lengthV1, choiceMode: 'balanced', choiceCount: 8, collapseReports });
  const ch = n.chapter as Json;
  for (const k of ['part', 'sagaId', 'locations', 'memoryRefs']) delete ch[k];
  delete n.sagas;
  n.schemaVersion = 1;
  (state.protagonist as Json).schemaVersion = 3;
  raw.schemaVersion = 3;
  return raw;
}

describe('7.2H — migração narrativa 1 → 2', () => {
  it('migra a campanha v3 sem tocar em mecânica, tempo e personagem', () => {
    const raw = legacyV3();
    const res = migrateCampaignEnvelope(3, raw);
    expect(res.error).toBeUndefined();
    const c = res.campaign!;
    expect(c.schemaVersion).toBe(CAMPAIGN_SCHEMA_VERSION);
    const st = raw.state as Json;
    expect(c.state.mechanics).toEqual(st.mechanics);
    expect(c.state.time).toEqual(st.time);
    expect(c.state.family).toEqual(st.family);
    const n = c.state.narrative!;
    expect(n.schemaVersion).toBe(2);
    expect(n.prefs.length).toBe('literary'); // "extensa" → Literário
    expect(n.prefs.choiceMode).toBe('balanced'); // escolha do jogador preservada
    expect(n.prefs).toMatchObject({ mode: 'chapters', showDuration: false, autoContinue: true, stopOnDecision: true, reports: 'milestones' });
    expect(n.chapter).toMatchObject({ part: 1, sagaId: null, locations: [], memoryRefs: [] });
    expect(n.chapter?.bodyLines).toEqual(((st.narrative as Json).chapter as Json).bodyLines);
    expect(n.sagas).toEqual([]);
  });

  it('mapeia todas as extensões antigas e respeita relatórios sempre abertos', () => {
    const map: Record<string, string> = { 'very-brief': 'brief', brief: 'brief', moderate: 'normal', detailed: 'immersive', extensive: 'literary', adaptive: 'adaptive' };
    for (const [from, to] of Object.entries(map)) expect(migrateCampaignEnvelope(3, legacyV3(from)).campaign?.state.narrative?.prefs.length).toBe(to);
    expect(migrateCampaignEnvelope(3, legacyV3('adaptive', false)).campaign?.state.narrative?.prefs.reports).toBe('every-turn');
  });

  it('campanha v3 sem narrativa continua sem narrativa', () => {
    const raw = legacyV3();
    delete (raw.state as Json).narrative;
    const c = migrateCampaignEnvelope(3, raw).campaign!;
    expect(c.state.narrative).toBeUndefined();
  });
});

describe('7.2H — IndexedDB migra ao abrir', () => {
  const dbs: WwDatabase[] = [];
  afterEach(async () => {
    for (const d of dbs.splice(0)) {
      d.close();
      await d.delete();
    }
  });

  it('abre um save v3, guarda o original como anexo e registra a migração', async () => {
    const db = new WwDatabase(`wwrpg-mig72-${Date.now()}`);
    await db.open();
    dbs.push(db);
    const migratedOnce = migrateCampaignEnvelope(3, legacyV3()).campaign!;
    await createCampaign(db, migratedOnce);
    // Simula um save gravado pela versão anterior do jogo.
    const row = (await db.states.get(migratedOnce.id))!;
    const raw = legacyV3();
    raw.id = migratedOnce.id;
    await db.states.put({ ...row, data: raw as never });

    const loaded = await loadCampaign(db, migratedOnce.id);
    if ('error' in loaded) throw new Error(loaded.error);
    expect(loaded.record.schemaVersion).toBe(CAMPAIGN_SCHEMA_VERSION);
    expect(loaded.record.state.narrative?.schemaVersion).toBe(2);
    expect(loaded.meta.lifecycle).not.toBe('damaged');
    const atts = await db.attachments.where('campaignId').equals(migratedOnce.id).toArray();
    expect(atts.some((a) => a.id.startsWith('original-v3-'))).toBe(true);
    const migs = await db.migrations.where('campaignId').equals(migratedOnce.id).toArray();
    expect(migs.some((m) => m.kind === 'campaign-schema' && m.from === '3' && m.to === String(CAMPAIGN_SCHEMA_VERSION) && m.status === 'done')).toBe(true);
  });
});
