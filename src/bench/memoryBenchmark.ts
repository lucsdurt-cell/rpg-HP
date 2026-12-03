/**
 * Medições reais da persistência e da memória (etapa 5, §142). Executado por `npm run bench:memory`
 * no Node com fake-indexeddb (IndexedDB em memória). Os números NÃO representam um navegador real:
 * servem para comparar cenários entre si e detectar regressões. Dados são simulados e marcados.
 */
import { WwDatabase } from '@/services/persistence/db';
import { loadCampaign, saveState } from '@/services/persistence/campaignDb';
import { createCheckpoint } from '@/services/persistence/checkpoints';
import { buildNarrativeContext, queryEntries } from '@/services/persistence/memoryDb';
import { storageReport } from '@/services/persistence/storageInfo';
import { commitImport, exportCampaign, readImportFile } from '@/services/persistence/transfer';
import { playerViewer } from '@/engine/memory/visibility';
import { seedCentury, type CenturySpec } from './centuryDataset';

export interface MemoryBenchRow {
  label: string;
  entries: number;
  seedMs: number;
  loadMs: number;
  saveMs: number;
  searchMs: number;
  contextMs: number;
  checkpointMs: number;
  exportMs: number;
  importMs: number;
  exportKB: number;
  storedKB: number;
  heapMB: number | null;
}

export interface BenchScenario {
  id: string;
  label: string;
  spec: CenturySpec;
  campaigns?: number;
}

const base = { chapters: 0, people: 50, promises: 20, decisions: 30, chapterChars: 3000 };
export const SCENARIOS: BenchScenario[] = [
  { id: '100', label: '100 registros', spec: { ...base, events: 100, people: 0, promises: 0, decisions: 0 } },
  { id: '1k', label: '1.000 registros', spec: { ...base, events: 900 } },
  { id: '10k', label: '10.000 registros', spec: { ...base, events: 9900 } },
  { id: '100k', label: '100.000 registros estruturados', spec: { ...base, events: 99_900 } },
  { id: 'ch1k', label: '1.000 capítulos (3.000 caracteres cada)', spec: { ...base, events: 500, chapters: 1000 } },
  { id: 'ch5k', label: '5.000 capítulos demonstrativos', spec: { ...base, events: 500, chapters: 5000 } },
  { id: 'multi', label: '5 campanhas × 2.000 registros (mede a 1ª)', spec: { ...base, events: 1900 }, campaigns: 5 },
  { id: 'century', label: 'Cem anos (8.000 acont., 1.000 cap., 300 pessoas)', spec: { events: 8000, chapters: 1000, people: 300, promises: 150, decisions: 400, chapterChars: 4000 } },
];

const proc = (globalThis as { process?: { memoryUsage?: () => { heapUsed: number } } }).process;
const heap = () => (proc?.memoryUsage ? proc.memoryUsage().heapUsed / 1048576 : null);

async function timed<T>(now: () => number, fn: () => Promise<T>): Promise<[T, number]> {
  const t = now();
  const r = await fn();
  return [r, Math.round((now() - t) * 10) / 10];
}

export async function runMemoryBenchmarks(now: () => number, only: string[] = [], onRow: (r: MemoryBenchRow) => void = () => {}): Promise<MemoryBenchRow[]> {
  const rows: MemoryBenchRow[] = [];
  let k = 0;
  for (const sc of SCENARIOS) {
    if (only.length && !only.includes(sc.id)) continue;
    const db = new WwDatabase(`bench-${sc.id}-${++k}`);
    await db.open();
    const h0 = heap();
    let seeded: Awaited<ReturnType<typeof seedCentury>> | null = null;
    const [, seedMs] = await timed(now, async () => {
      for (let i = 0; i < (sc.campaigns ?? 1); i++) {
        const s = await seedCentury(db, sc.spec, `BENCH-${sc.id}-${i}`);
        if (i === 0) seeded = s;
      }
    });
    const { campaign: c, count, end } = seeded!;
    const viewer = playerViewer(c.protagonistId, 'immersion');
    const [loaded, loadMs] = await timed(now, () => loadCampaign(db, c.id));
    if (!('record' in loaded)) throw new Error('falha ao carregar');
    const next = { ...loaded.record, state: { ...loaded.record.state, time: { ...loaded.record.state.time, clock: { ...loaded.record.state.time.clock, now: end } } } };
    const [, saveMs] = await timed(now, () => saveState(db, next, { expectedRevision: loaded.revision, operationId: 'bench-save', type: 'bench' }));
    const [, searchMs] = await timed(now, () => queryEntries(db, c.id, viewer, { text: 'masmorra feitiço', limit: 25 }));
    const [, contextMs] = await timed(now, () =>
      buildNarrativeContext(db, { campaignId: c.id, viewer, situation: 'conversation', at: end, location: '', present: ['sim-npc-0'], subject: 'reencontro', objective: '', limit: 12 }),
    );
    const [, checkpointMs] = await timed(now, () => createCheckpoint(db, c.id, { kind: 'manual', name: 'bench' }));
    const [exp, exportMs] = await timed(now, () => exportCampaign(db, c.id, { includeCheckpoints: false, includeAttachments: false, compress: true }));
    const h1 = heap();
    const db2 = new WwDatabase(`bench-${sc.id}-imp-${k}`);
    await db2.open();
    const [, importMs] = await timed(now, async () => commitImport(db2, await readImportFile(db2, exp.blob), 'new'));
    const rep = await storageReport(db);
    const mine = rep.perCampaign.find((p) => p.id === c.id);
    // Tamanho serializado (UTF-8) dos registros e capítulos desta campanha: aproximação do que o navegador guarda.
    const enc = new TextEncoder();
    let entryBytes = 0;
    await db.entries.where('campaignId').equals(c.id).each((e) => { entryBytes += enc.encode(JSON.stringify(e)).length; });
    await db.bodies.where('campaignId').equals(c.id).each((b) => { entryBytes += enc.encode(JSON.stringify(b)).length; });
    rows.push({
      label: sc.label,
      entries: count,
      seedMs,
      loadMs,
      saveMs,
      searchMs,
      contextMs,
      checkpointMs,
      exportMs,
      importMs,
      exportKB: Math.round(exp.bytes / 1024),
      storedKB: mine ? Math.round((mine.stateBytes + mine.checkpointBytes + entryBytes) / 1024) : 0,
      heapMB: h0 !== null && h1 !== null ? Math.round((h1 - h0) * 10) / 10 : null,
    });
    onRow(rows[rows.length - 1]!);
    db.close();
    db2.close();
    await db.delete();
    await db2.delete();
  }
  return rows;
}
