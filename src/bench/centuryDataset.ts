/**
 * Dados SIMULADOS de "cem anos de campanha" (§140/§142). Não são narrativa: títulos e textos são
 * marcados "[SIMULAÇÃO]", capítulos têm `demo: true` e todos os registros levam a etiqueta
 * "simulacao". Servem apenas para medir persistência, pesquisa e recuperação de contexto.
 */
import { applyPreset, createDefaultDraft } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { minuteOfDate } from '@/engine/time/calendar';
import type { EntryInput } from '@/engine/memory/records';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { WwDatabase } from '@/services/persistence/db';
import { createCampaign, recordEntries } from '@/services/persistence/campaignDb';

export const SIM_TAG = 'simulacao';
const DAY = 1440;

export function simCampaign(seed: string, id?: string): CampaignRecord {
  const d = applyPreset(createDefaultDraft(seed), 'zero-to-unlimited');
  const r = buildCampaign({ ...d, identity: { ...d.identity, firstName: 'Simulação', lastName: 'Centenária' } }, { now: new Date('2026-12-03T12:00:00Z') });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return id ? { ...r.campaign, id } : r.campaign;
}

export interface CenturySpec {
  events: number;
  chapters: number;
  people: number;
  promises: number;
  decisions: number;
  /** Caracteres do texto integral de cada capítulo (guardado à parte, nunca na lista). */
  chapterChars: number;
}

const WORDS = ['biblioteca', 'feitiço', 'poção', 'corredor', 'torre', 'lago', 'floresta', 'professora', 'carta', 'mapa', 'varinha', 'coruja', 'jardim', 'estufa', 'masmorra', 'vila'];

/** Gera entradas distribuídas por 100 anos a partir de `start`. Determinístico. */
export function centuryEntries(spec: CenturySpec, start: number, protagonistId: string): EntryInput[] {
  const span = 100 * 365 * DAY;
  const out: EntryInput[] = [];
  const at = (i: number, total: number) => start + Math.floor(((i + 0.5) / total) * span);
  for (let i = 0; i < spec.people; i++)
    out.push({
      id: `sim-person-${i}`, at: at(i, spec.people), title: `[SIMULAÇÃO] Pessoa ${i}`, importance: 'common', tags: [SIM_TAG],
      data: { kind: 'person', characterId: `sim-npc-${i}`, knownName: `Pessoa ${i}`, aliases: [], firstMetAt: at(i, spec.people), lastMetAt: null, locations: [], knownInfo: [] },
    });
  for (let i = 0; i < spec.events; i++) {
    const w = WORDS[i % WORDS.length]!;
    const w2 = WORDS[(i * 7) % WORDS.length]!;
    out.push({
      id: `sim-ev-${i}`, at: at(i, spec.events), title: `[SIMULAÇÃO] Acontecimento ${i} na ${w}`, text: `Registro simulado sobre ${w} e ${w2}.`,
      importance: i % 97 === 0 ? 'important' : i % 13 === 0 ? 'common' : 'trivial', tags: [SIM_TAG, w], entities: i % 5 === 0 ? [`sim-npc-${i % Math.max(1, spec.people)}`] : [],
      data: { kind: 'event', category: i % 11 === 0 ? 'discovery' : 'personal', until: null, count: 1, milestone: i % 997 === 0, rulesVersion: 'sim' },
    });
  }
  for (let i = 0; i < spec.promises; i++)
    out.push({
      id: `sim-pr-${i}`, at: at(i, spec.promises), title: `[SIMULAÇÃO] Promessa ${i}`, importance: 'important', tags: [SIM_TAG], entities: [`sim-npc-${i % Math.max(1, spec.people)}`],
      data: { kind: 'promise', authorId: protagonistId, recipientId: `sim-npc-${i % Math.max(1, spec.people)}`, content: `Promessa simulada ${i}`, context: '', conditions: '', deadline: null, state: 'active', witnesses: [], resolution: null },
    });
  for (let i = 0; i < spec.decisions; i++)
    out.push({
      id: `sim-dec-${i}`, at: at(i, spec.decisions), title: `[SIMULAÇÃO] Decisão ${i}`, importance: 'common', tags: [SIM_TAG],
      data: { kind: 'decision', situation: 'Situação simulada', participants: [], options: [], choiceId: null, customAction: '', result: '', immediate: [], pendingConsequences: [], state: 'resolved' },
    });
  for (let i = 0; i < spec.chapters; i++)
    out.push({
      id: `sim-ch-${i}`, at: at(i, spec.chapters), title: `[SIMULAÇÃO] Capítulo demonstrativo ${i + 1}`, importance: 'common', tags: [SIM_TAG],
      data: {
        kind: 'chapter', number: i + 1, arcId: null, endAt: null, locations: [], characters: [],
        summary: { happened: [`Resumo simulado do capítulo ${i + 1}.`], decisions: [], consequences: [], stateChanges: [], discoveries: [], promises: [], objectives: [], openQuestions: [] },
        state: 'done', demo: true, bodyChars: spec.chapterChars,
      },
    });
  return out;
}

/** Cria a campanha simulada e grava entradas em lotes (o texto integral dos capítulos fica em `bodies`). */
export async function seedCentury(db: WwDatabase, spec: CenturySpec, seed = 'SIM-100', id?: string) {
  const c = simCampaign(seed, id);
  await createCampaign(db, c, { name: `[SIMULAÇÃO] Cem anos (${seed})` });
  const start = c.state.time.clock.now || minuteOfDate({ year: 1991, month: 9, day: 1 }, 8);
  const all = centuryEntries(spec, start, c.protagonistId);
  for (let i = 0; i < all.length; i += 2000) await recordEntries(db, c.id, all.slice(i, i + 2000));
  if (spec.chapters > 0) {
    const text = ('Texto demonstrativo de capítulo. ').repeat(Math.max(1, Math.ceil(spec.chapterChars / 33))).slice(0, spec.chapterChars);
    for (let i = 0; i < spec.chapters; i += 500) {
      const rows = [];
      for (let j = i; j < Math.min(spec.chapters, i + 500); j++) rows.push({ campaignId: c.id, id: `sim-ch-${j}`, text, dialogues: [], actions: [], mechanicalResults: [] });
      await db.bodies.bulkPut(rows);
    }
  }
  return { campaign: c, count: all.length, start, end: start + 100 * 365 * DAY };
}
