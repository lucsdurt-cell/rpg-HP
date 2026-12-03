/**
 * Etapa 5 — memória persistente: comandos e permissões (inclusive da futura IA), promessas ao longo
 * de décadas, segredos fora da pesquisa, isolamento entre campanhas, notas do jogador, resumos,
 * linha do tempo e montagem de contexto com orçamento.
 */
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WwDatabase } from '@/services/persistence/db';
import { createCampaign, recordEntries, saveState } from '@/services/persistence/campaignDb';
import { buildNarrativeContext, getEntry, queryEntries, runMemoryCommand, summarizeAndStore, timelinePage, changesOf } from '@/services/persistence/memoryDb';
import { playerViewer, type Viewer } from '@/engine/memory/visibility';
import { minuteOfDate } from '@/engine/time/calendar';
import type { EntryInput } from '@/engine/memory/records';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { campaignFixture } from './timeHelpers';

vi.setConfig({ testTimeout: 60_000 });

const dbs: WwDatabase[] = [];
let n = 0;
async function setup(seed: string, id?: string): Promise<{ db: WwDatabase; c: CampaignRecord }> {
  const db = new WwDatabase(`wwrpg-mem-${Date.now()}-${++n}`);
  await db.open();
  dbs.push(db);
  const base = campaignFixture(seed);
  const c = id ? { ...base, id } : base;
  await createCampaign(db, c);
  return { db, c };
}
afterEach(async () => {
  for (const d of dbs.splice(0)) {
    d.close();
    await d.delete();
  }
});

const NPC = 'npc-mentora';
const now = (c: CampaignRecord) => c.state.time.clock.now;
const viewers = (pid: string) => ({
  player: playerViewer(pid, 'immersion'),
  protagonist: { role: 'protagonist', characterId: pid, protagonistId: pid, spoilers: 'immersion' } satisfies Viewer,
  npc: { role: 'npc', characterId: NPC, protagonistId: pid, spoilers: 'immersion' } satisfies Viewer,
  admin: { role: 'admin', characterId: pid, protagonistId: pid, spoilers: 'full' } satisfies Viewer,
});
const atYear = (c: CampaignRecord, year: number): CampaignRecord => {
  const m = minuteOfDate({ year, month: 9, day: 1 }, 10);
  return { ...c, state: { ...c.state, time: { ...c.state.time, clock: { ...c.state.time.clock, now: m } } } };
};
const filler = (count: number, from: number, step: number, prefix = 'f'): EntryInput[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix}:${i}`,
    at: from + i * step,
    title: `Dia comum ${i} na biblioteca`,
    text: 'Leitura, aula e refeição no salão principal.',
    importance: 'trivial' as const,
    tags: ['rotina'],
    data: { kind: 'event' as const, category: 'personal' as const, until: null, count: 1, milestone: false, rulesVersion: '' },
  }));

describe('comandos e permissões', () => {
  it('a IA não cria fatos, promessas nem memórias/conhecimentos confirmados', async () => {
    const { db, c } = await setup('MEM-1');
    const base = { operationId: 'ai-1', at: now(c) };
    expect(await runMemoryCommand(db, c.id, { ...base, type: 'record-fact', entityId: c.protagonistId, property: 'casa', value: 'x', title: 'Fato', exclusive: true }, 'ai')).toMatchObject({ ok: false, code: 'forbidden-for-ai' });
    expect(await runMemoryCommand(db, c.id, { ...base, type: 'record-memory', ownerId: NPC, title: 'Viu algo', text: '', memoryKind: 'experience', truth: 'confirmed', confidence: 90 }, 'ai')).toMatchObject({ ok: false, code: 'ai-confirmed' });
    expect(await runMemoryCommand(db, c.id, { ...base, type: 'record-promise', authorId: c.protagonistId, recipientId: NPC, content: 'Voltar', context: '', conditions: '', deadline: null, witnesses: [] }, 'ai')).toMatchObject({ ok: false });
    const ok = await runMemoryCommand(db, c.id, { ...base, type: 'record-memory', ownerId: NPC, title: 'Viu algo', text: 'Talvez', memoryKind: 'experience', truth: 'rumor', confidence: 40 }, 'ai');
    expect(ok.ok).toBe(true);
    // Fatos só pelo motor.
    expect(await runMemoryCommand(db, c.id, { ...base, operationId: 'p-1', type: 'record-fact', entityId: c.protagonistId, property: 'casa', value: 'x', title: 'Fato', exclusive: true }, 'player')).toMatchObject({ ok: false, code: 'engine-only' });
  });

  it('é idempotente: repetir o mesmo operationId não duplica', async () => {
    const { db, c } = await setup('MEM-2');
    const cmd = { type: 'record-event', operationId: 'ev-1', at: now(c), title: 'Primeira visita ao Beco', text: '', category: 'personal', milestone: false };
    await runMemoryCommand(db, c.id, cmd, 'player');
    await runMemoryCommand(db, c.id, cmd, 'player');
    expect(await db.entries.where('[campaignId+kind]').equals([c.id, 'event']).filter((e) => e.title.startsWith('Primeira')).count()).toBe(1);
  });

  it('notas do jogador nunca são visíveis aos personagens', async () => {
    const { db, c } = await setup('MEM-3');
    const v = viewers(c.protagonistId);
    const r = await runMemoryCommand(db, c.id, { type: 'create-note', operationId: 'nota-1', at: now(c), title: 'Desconfio da mentora', body: 'Ela mente sobre o cofre.', entryKind: 'player-note' }, 'player');
    if (!r.ok) throw new Error(r.message);
    const id = r.entries![0]!.id;
    expect(await getEntry(db, c.id, id, v.player)).not.toBeNull();
    expect(await getEntry(db, c.id, id, v.protagonist)).toBeNull();
    expect(await getEntry(db, c.id, id, v.npc)).toBeNull();
    const edit = await runMemoryCommand(db, c.id, { type: 'edit-note', operationId: 'nota-1-e', id, title: 'Confio na mentora', body: 'Engano meu.', tags: ['revisada'], reason: 'mudei de ideia' }, 'player');
    expect(edit.ok).toBe(true);
    expect((await changesOf(db, c.id, id)).length).toBeGreaterThan(0);
  });
});

describe('promessas ao longo de décadas', () => {
  it('promessa de 1991 continua ativa e aparece no contexto em 2050, enterrada sob milhares de registros', async () => {
    const { db, c } = await setup('MEM-4');
    const v = viewers(c.protagonistId);
    const r = await runMemoryCommand(db, c.id, { type: 'record-promise', operationId: 'prom-1', at: now(c), authorId: c.protagonistId, recipientId: NPC, content: 'Proteger o diário da família da mentora', context: 'Na despedida em King’s Cross', conditions: '', deadline: null, witnesses: [] }, 'player');
    if (!r.ok) throw new Error(r.message);
    const promiseId = r.entries![0]!.id;
    // 3000 dias triviais entre 1991 e 2050.
    await recordEntries(db, c.id, filler(3000, now(c) + 1440, 10_000));
    const c2050 = atYear(c, 2050);
    await saveState(db, c2050, { expectedRevision: 1, operationId: 'salto', type: 'test' });
    const bundle = await buildNarrativeContext(db, { campaignId: c.id, viewer: v.protagonist, situation: 'conversation', at: now(c2050), location: '', present: [NPC], subject: 'reencontro', objective: '', limit: 12 });
    const item = bundle.memories.find((m) => m.ref.id === promiseId);
    expect(item).toBeDefined();
    expect(item!.untrusted).toBe(true);
    expect(bundle.estimate.chars).toBeLessThanOrEqual(24_000);
    // O tempo não apaga: sem prazo, não pode expirar; cumprir exige evidência.
    const at2050 = now(c2050);
    expect(await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'pr-x', id: promiseId, to: 'expired', at: at2050, note: '', evidence: [], correction: false }, 'player')).toMatchObject({ ok: false, code: 'no-deadline' });
    expect(await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'pr-y', id: promiseId, to: 'fulfilled', at: at2050, note: '', evidence: [], correction: false }, 'player')).toMatchObject({ ok: false, code: 'no-evidence' });
    // Evidência precisa existir de verdade.
    expect(await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'pr-w', id: promiseId, to: 'fulfilled', at: at2050, note: 'x', evidence: [{ kind: 'event', id: 'inexistente', rel: 'resolves' }], correction: false }, 'player')).toMatchObject({ ok: false, code: 'missing-evidence' });
    const done = await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'pr-z', id: promiseId, to: 'fulfilled', at: at2050, note: 'Devolvido', evidence: [{ kind: 'event', id: 'f:10', rel: 'resolves' }], correction: false }, 'player');
    expect(done.ok).toBe(true);
    expect((await db.entries.get([c.id, promiseId]))?.data).toMatchObject({ state: 'fulfilled' });
  });

  it('promessa com prazo só expira depois do prazo', async () => {
    const { db, c } = await setup('MEM-5');
    const r = await runMemoryCommand(db, c.id, { type: 'record-promise', operationId: 'prom-2', at: now(c), authorId: c.protagonistId, recipientId: NPC, content: 'Devolver o livro', context: '', conditions: '', deadline: now(c) + 7 * 1440, witnesses: [] }, 'player');
    if (!r.ok) throw new Error(r.message);
    const id = r.entries![0]!.id;
    expect(await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'e1', id, to: 'expired', at: now(c) + 1440, note: '', evidence: [], correction: false }, 'player')).toMatchObject({ ok: false, code: 'not-due' });
    expect((await runMemoryCommand(db, c.id, { type: 'resolve-promise', operationId: 'e2', id, to: 'expired', at: now(c) + 8 * 1440, note: '', evidence: [], correction: false }, 'player')).ok).toBe(true);
    expect(await runMemoryCommand(db, c.id, { type: 'record-promise', operationId: 'futura', at: now(c) + 99_999, authorId: c.protagonistId, recipientId: NPC, content: 'x', context: '', conditions: '', deadline: null, witnesses: [] }, 'player')).toMatchObject({ ok: false, code: 'future' });
  });
});

describe('visibilidade, pesquisa e isolamento', () => {
  it('segredos não casam por palavra-chave para quem não os conhece', async () => {
    const { db, c } = await setup('MEM-6');
    const v = viewers(c.protagonistId);
    await runMemoryCommand(db, c.id, { type: 'record-memory', operationId: 'seg-1', at: now(c), ownerId: NPC, title: 'Esconderijo do medalhão', text: 'O medalhão está sob o assoalho da estufa três.', memoryKind: 'experience', truth: 'confirmed', confidence: 100, visibility: { level: 'secret' } }, 'engine');
    const forPlayer = await queryEntries(db, c.id, v.player, { text: 'medalhão' });
    expect(forPlayer.items).toHaveLength(0);
    const forProtagonist = await queryEntries(db, c.id, v.protagonist, { text: 'assoalho' });
    expect(forProtagonist.items).toHaveLength(0);
    const forOwner = await queryEntries(db, c.id, v.npc, { text: 'assoalho' });
    expect(forOwner.items).toHaveLength(1);
    const forAdmin = await queryEntries(db, c.id, v.admin, { text: 'medalhão' });
    expect(forAdmin.items).toHaveLength(1);
    const ctx = await buildNarrativeContext(db, { campaignId: c.id, viewer: v.protagonist, situation: 'research', at: now(c), location: '', present: [NPC], subject: 'medalhão', objective: '', limit: 10 });
    expect(JSON.stringify(ctx)).not.toContain('assoalho');
  });

  it('uma campanha nunca enxerga registros de outra (nem pela pesquisa)', async () => {
    const { db, c } = await setup('MEM-7', 'camp-a');
    const b = { ...campaignFixture('MEM-7B'), id: 'camp-b' };
    await createCampaign(db, b);
    await runMemoryCommand(db, b.id, { type: 'record-event', operationId: 'b-1', at: now(b), title: 'Duelo no corujal', text: '', category: 'personal', milestone: false }, 'player');
    const res = await queryEntries(db, c.id, viewers(c.protagonistId).admin, { text: 'corujal' });
    expect(res.items).toHaveLength(0);
    expect((await queryEntries(db, b.id, viewers(b.protagonistId).admin, { text: 'corujal' })).items).toHaveLength(1);
  });

  it('pesquisa paginada, por entidade e por importância', async () => {
    const { db, c } = await setup('MEM-8');
    await recordEntries(db, c.id, filler(120, now(c), 60));
    const v = viewers(c.protagonistId).player;
    const p1 = await queryEntries(db, c.id, v, { text: 'biblioteca', limit: 50 });
    expect(p1.items).toHaveLength(50);
    expect(p1.hasMore).toBe(true);
    expect(p1.total).toBe(120);
    const p3 = await queryEntries(db, c.id, v, { text: 'biblioteca', limit: 50, offset: 100 });
    expect(p3.items).toHaveLength(20);
    expect((await queryEntries(db, c.id, v, { minImportance: 'fundamental' })).items.every((x) => x.entry.importance === 'fundamental')).toBe(true);
  });
});

describe('linha do tempo, resumos e contexto', () => {
  it('linha do tempo paginada agrupada por ano', async () => {
    const { db, c } = await setup('MEM-9');
    await recordEntries(db, c.id, filler(400, now(c), 2 * 1440));
    const v = viewers(c.protagonistId).player;
    const page = await timelinePage(db, c.id, v, 'year', { limit: 100 });
    expect(page.count).toBe(100);
    expect(page.nextBefore).not.toBeNull();
    const next = await timelinePage(db, c.id, v, 'year', { limit: 100, before: page.nextBefore });
    expect(next.groups.length).toBeGreaterThan(0);
    const firstAt = page.groups[0]!.items[0]!.entry.at!;
    expect(next.groups[0]!.items[0]!.entry.at!).toBeLessThan(firstAt);
  });

  it('resumo de período preserva marcos e liga resumos inferiores', async () => {
    const { db, c } = await setup('MEM-10');
    const start = now(c);
    await recordEntries(db, c.id, [
      ...filler(20, start + 60, 1440),
      { id: 'marco', at: start + 5 * 1440, title: 'Descobriu o mapa do castelo', importance: 'fundamental', data: { kind: 'event', category: 'discovery', until: null, count: 1, milestone: true, rulesVersion: '' } },
    ]);
    const v = viewers(c.protagonistId).player;
    const week = await summarizeAndStore(db, c.id, 'week', start, start + 7 * 1440, 'Primeira semana', v);
    const month = await summarizeAndStore(db, c.id, 'month', start, start + 30 * 1440, 'Primeiro mês', v);
    expect(week.data.kind === 'summary' && JSON.stringify(week.data)).toContain('marco');
    expect((await db.entries.get([c.id, week.id]))?.data).toMatchObject({ parentId: month.id });
  });

  it('contexto respeita o orçamento e avisa quando fica incompleto', async () => {
    const { db, c } = await setup('MEM-11');
    await recordEntries(db, c.id, filler(600, now(c) - 600 * 60, 60).map((e, i) => ({ ...e, title: `Reuniao${i} especial`, tags: [`assunto-${i}`], importance: 'important' as const, entities: [NPC], text: 'x'.repeat(900) })));
    const bundle = await buildNarrativeContext(db, { campaignId: c.id, viewer: viewers(c.protagonistId).protagonist, situation: 'conversation', at: now(c), location: '', present: [NPC], subject: '', objective: '', limit: 200, budgetChars: 6_000 });
    expect(bundle.estimate.chars).toBeLessThanOrEqual(6_000);
    // Itens não obrigatórios cortados geram aviso; `complete` só fica falso se algo obrigatório faltar.
    expect(bundle.warnings.some((w) => /orçamento/.test(w))).toBe(true);
    expect(bundle.memories.length).toBeLessThan(600);
    expect(bundle.estimate.label).toMatch(/estimativa/i);
    expect(bundle.instructions.length).toBeGreaterThan(0);
  });
});
