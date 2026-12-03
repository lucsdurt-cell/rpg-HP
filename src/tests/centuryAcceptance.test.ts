/**
 * Etapa 5 — cenários de aceitação §140 (cem anos, dados SIMULADOS e marcados) e §141 (transferência
 * entre bancos independentes com comparação do estado completo).
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WwDatabase } from '@/services/persistence/db';
import { getState, loadCampaign, saveState } from '@/services/persistence/campaignDb';
import { createCheckpoint, verifyCheckpoint } from '@/services/persistence/checkpoints';
import { buildNarrativeContext, getChapterBody, queryEntries, runMemoryCommand, summarizeAndStore, timelinePage } from '@/services/persistence/memoryDb';
import { validateCampaign } from '@/services/persistence/recovery';
import { storageReport } from '@/services/persistence/storageInfo';
import { commitImport, exportCampaign, readImportFile } from '@/services/persistence/transfer';
import { playerViewer } from '@/engine/memory/visibility';
import { runAdvance } from '@/engine/time/advance';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { buildRoutine } from '@/engine/time/routines';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { SIM_TAG, seedCentury, simCampaign } from '@/bench/centuryDataset';
import { createCampaign } from '@/services/persistence/campaignDb';
import { req, spec as routineSpec, tcmd } from './timeHelpers';

function advanceCampaign(c: CampaignRecord, days: number): CampaignRecord {
  const r = runAdvance(simFromCampaign(c), req({ kind: 'duration', amount: days, unit: 'day' }, { operationId: `adv-${c.state.time.clock.now}-${days}` }));
  if (!r.ok) throw new Error(r.message);
  return applySim(c, r.sim.time, r.sim.char.mechanics);
}

vi.setConfig({ testTimeout: 180_000 });

let n = 0;
const dbs: WwDatabase[] = [];
async function freshDb(label: string) {
  const db = new WwDatabase(`wwrpg-${label}-${Date.now()}-${++n}`);
  await db.open();
  dbs.push(db);
  return db;
}
afterEach(async () => {
  for (const d of dbs.splice(0)) {
    d.close();
    await d.delete();
  }
});

describe('§140 Cem anos de campanha (dados simulados)', () => {
  it('carrega seletivamente, pesquisa, recupera memória antiga, exporta/importa, valida e isola', async () => {
    const db = await freshDb('century');
    const spec = { events: 6000, chapters: 1000, people: 300, promises: 150, decisions: 300, chapterChars: 4000 };
    const { campaign: c, count, start, end } = await seedCentury(db, spec, 'SIM-ACC');
    expect(count).toBe(6000 + 1000 + 300 + 150 + 300);
    const other = simCampaign('SIM-OUTRA');
    await createCampaign(db, other);

    // Carregamento inicial seletivo: só metadados + estado (sem registros nem capítulos).
    const loaded = await loadCampaign(db, c.id);
    expect('record' in loaded).toBe(true);
    if (!('record' in loaded)) return;
    expect(JSON.stringify(loaded.record).length).toBeLessThan(400_000);
    expect(loaded.meta.memorySeq).toBeGreaterThanOrEqual(count);

    // Pesquisa paginada e capítulo carregado só ao abrir.
    const viewer = playerViewer(c.protagonistId, 'immersion');
    const page = await queryEntries(db, c.id, viewer, { text: 'masmorra', limit: 25 });
    expect(page.items.length).toBe(25);
    expect(page.items.every((v) => v.entry.tags.includes(SIM_TAG))).toBe(true);
    const chapters = await queryEntries(db, c.id, viewer, { kinds: ['chapter'], limit: 20 });
    expect(chapters.items.length).toBe(20);
    expect(chapters.items.every((v) => v.entry.data.kind === 'chapter' && v.entry.data.demo)).toBe(true);
    const body = await getChapterBody(db, c.id, 'sim-ch-999');
    expect(body?.text.length).toBe(4000);

    // Linha do tempo por década, paginada.
    const tl = await timelinePage(db, c.id, viewer, 'decade', { limit: 50 });
    expect(tl.groups.length).toBeGreaterThan(0);

    // Promessa do primeiro ano aparece no contexto cem anos depois, com a pessoa presente.
    const late = { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: end } } } };
    await saveState(db, late, { expectedRevision: 1, operationId: 'salto-100', type: 'test' });
    const ctx = await buildNarrativeContext(db, { campaignId: c.id, viewer, situation: 'conversation', at: end, location: '', present: ['sim-npc-0'], subject: 'reencontro', objective: '', limit: 12 });
    expect(ctx.memories.some((m) => m.ref.id === 'sim-pr-0')).toBe(true);

    // Resumo de um ano (hierárquico, regras — sem IA).
    const sum = await summarizeAndStore(db, c.id, 'year', start, start + 365 * 1440, '[SIMULAÇÃO] Primeiro ano', viewer);
    expect(sum.data.kind === 'summary' && sum.data.sourceCount > 0).toBe(true);

    // Checkpoint, integridade e isolamento.
    const cp = await createCheckpoint(db, c.id, { kind: 'manual', name: 'Cem anos' });
    expect((await verifyCheckpoint(db, c.id, cp.id)).ok).toBe(true);
    expect((await validateCampaign(db, c.id)).problems).toEqual([]);
    expect((await queryEntries(db, other.id, playerViewer(other.protagonistId, 'immersion'), { text: 'masmorra', limit: 5 })).items).toEqual([]);

    // Consumo de armazenamento (estimado pelo tamanho serializado).
    const rep = await storageReport(db);
    const mine = rep.perCampaign.find((p) => p.id === c.id)!;
    expect(mine.entries).toBeGreaterThanOrEqual(count);

    // Exportação comprimida → importação como cópia em banco independente.
    const exp = await exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: true });
    expect(exp.compressed).toBe(true);
    const db2 = await freshDb('century-import');
    const preview = await readImportFile(db2, exp.blob);
    const meta2 = await commitImport(db2, preview, 'new');
    const n2 = await db2.entries.where('campaignId').equals(meta2.id).count();
    expect(n2).toBe(await db.entries.where('campaignId').equals(c.id).count());
    expect((await getChapterBody(db2, meta2.id, 'sim-ch-500'))?.text.length).toBe(4000);
    expect((await validateCampaign(db2, meta2.id)).problems).toEqual([]);
  });
});

describe('§141 Transferência entre bancos independentes', () => {
  it('exporta e importa preservando identidade, atributos, data, energia, rotinas, projetos, histórico, memórias e aleatoriedade', async () => {
    const db = await freshDb('transfer-a');
    let c = simCampaign('TRANSF-1');
    await createCampaign(db, c);
    // Atividades: rotina e projeto pelo motor do tempo; avanço de 10 dias.
    const pid = c.protagonistId;
    let t = tcmd(c.state.time, { type: 'create-project', characterId: pid, project: { name: 'Estudar runas antigas', category: 'academic-study', priority: 'normal', stages: [{ label: 'Leitura', requiredMinutes: 600 }] } }).time;
    t = { ...t, routines: [...t.routines, buildRoutine('rot-transf', pid, routineSpec({ name: 'Leitura noturna' }), t.clock.now)], planVersion: t.planVersion + 1 };
    c = { ...c, state: { ...c.state, time: t } };
    c = advanceCampaign(c, 10);
    await saveState(db, c, { expectedRevision: 1, operationId: 'ativ-1', type: 'test' });
    await runMemoryCommand(db, c.id, { type: 'record-event', operationId: 'ev-1', at: c.state.time.clock.now, title: 'Primeira aula de voo', text: 'Subiu meio metro.', category: 'personal', milestone: true }, 'player');
    await runMemoryCommand(db, c.id, { type: 'create-note', operationId: 'nt-1', at: c.state.time.clock.now, title: 'Lembrete', body: 'Treinar mais', entryKind: 'player-note' }, 'player');

    const exp = await exportCampaign(db, c.id, { includeCheckpoints: true, includeAttachments: true, compress: true });
    const db2 = await freshDb('transfer-b');
    const meta = await commitImport(db2, await readImportFile(db2, exp.blob), 'new');
    const a = (await getState(db, c.id))!;
    const b = (await getState(db2, meta.id))!;
    expect(b.state.protagonist).toEqual(a.state.protagonist);
    expect(b.state.mechanics).toEqual(a.state.mechanics);
    expect(b.state.time.clock).toEqual(a.state.time.clock);
    expect(b.state.time.routines).toEqual(a.state.time.routines);
    expect(b.state.time.projects).toEqual(a.state.time.projects);
    expect(b.state.time).toEqual(a.state.time);
    expect(b.state).toEqual(a.state);
    expect(b.seed).toEqual(a.seed);
    const ea = (await db.entries.where('campaignId').equals(c.id).toArray()).map((e) => [e.id, e.title, e.data]);
    const eb = (await db2.entries.where('campaignId').equals(meta.id).toArray()).map((e) => [e.id, e.title, e.data]);
    expect(eb).toEqual(ea);

    // Continuidade: a campanha importada continua avançando de forma determinística igual à original.
    const nextA = advanceCampaign(a, 3);
    const nextB = advanceCampaign(b, 3);
    expect(nextB.state.time.clock).toEqual(nextA.state.time.clock);
    expect(nextB.state.mechanics).toEqual(nextA.state.mechanics);
  });
});
