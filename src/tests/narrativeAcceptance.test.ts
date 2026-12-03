/**
 * Etapa 6 — aceitação (§160–§170): cenários iniciais, liberdade de ação, tempo, rotinas,
 * idempotência, compatibilidade de salvamentos e desempenho. Personagens fictícios.
 */
import { describe, expect, it } from 'vitest';
import { findTemplate } from '@/data/time/routineTemplates';
import { SCENARIO_IDS } from '@/types/creationEnums';
import { campaignSchema, type CampaignRecord } from '@/services/validation/creationSchemas';
import { buildRoutine } from '@/engine/time/routines';
import { validateStep } from '@/engine/narrative/validator';
import { narrativeSubject } from '@/engine/narrative/subject';
import { runTurn, startNarrative, type TurnInput } from '@/engine/narrative/turn';
import { NarrativeWindows } from '@/data/rules/narrativeRules';
import { campaignFixture } from './timeHelpers';

function started(seed: string, patch?: (c: CampaignRecord) => CampaignRecord): CampaignRecord {
  let c = campaignFixture(seed);
  if (patch) c = patch(c);
  return { ...c, state: { ...c.state, narrative: startNarrative(c, 1) } };
}

let k = 0;
function play(c: CampaignRecord, text: string, extra: Partial<TurnInput> = {}) {
  const r = runTurn(c, { id: `acc-${++k}`, mode: 'auto', text, choiceId: null, stateRevision: c.state.narrative!.scene!.refs.stateRevision, ...extra });
  if (!r.ok) throw new Error(`${r.code}: ${r.message}`);
  return r;
}

describe('§160 cenários iniciais', () => {
  it.each(SCENARIO_IDS)('cenário %s abre cena válida com 6–12 escolhas variadas, incluindo passiva', (scenarioId) => {
    const c = started(`SCN-${scenarioId}`, (x) => ({ ...x, initialContext: { ...x.initialContext, scenarioId } }));
    const sc = c.state.narrative!.scene!;
    expect(sc.choices.length).toBeGreaterThanOrEqual(6);
    expect(sc.choices.length).toBeLessThanOrEqual(12);
    expect(new Set(sc.choices.map((x) => x.approach)).size).toBeGreaterThanOrEqual(5);
    expect(sc.choices.some((x) => ['wait', 'nothing', 'ignore'].includes(x.approach))).toBe(true);
    expect(new Set(sc.choices.map((x) => x.text)).size).toBe(sc.choices.length);
    expect(campaignSchema.safeParse(c).success).toBe(true);
  });
});

describe('§164–§166 liberdade de ação e fidelidade', () => {
  it('ação boba, piada e ação absurda são aceitas como tentativas, sem punição automática nem mudança de atributos', () => {
    let c = started('FREE-1');
    for (const t of ['Tento equilibrar uma colher no nariz', 'Conto uma piada sobre sapos de chocolate', 'Começo a dançar sem motivo nenhum']) {
      const r = play(c, t);
      expect(r.interaction.outcomes.every((o) => o.grade !== 'blocked')).toBe(true);
      // Sem punição automática: nenhum atributo cai por causa da tentativa (o tempo gasto pode render progresso real do motor).
      for (const [id, a] of Object.entries(r.campaign.state.mechanics.attributes)) expect(a.units).toBeGreaterThanOrEqual(c.state.mechanics.attributes[id as keyof typeof c.state.mechanics.attributes].units);
      c = r.campaign;
    }
  });

  it('ação condicional executa só o caminho válido', () => {
    const c = started('FREE-2');
    const r = play(c, 'Se Fulano Inexistente estiver aqui, pergunto sobre a carta; senão, observo a sala');
    const live = r.interaction.outcomes.filter((o) => !o.skipped).map((o) => o.actionId);
    expect(live).toContain('observe');
    expect(live).not.toContain('ask');
  });

  it('ocupado ou com decisão obrigatória: a ação é recusada com motivo claro', () => {
    const c = started('FREE-3');
    const env = { scene: c.state.narrative!.scene!, subject: narrativeSubject(c), busy: 'Aula de Poções', requiredDecision: null, fatigue: 'rested' as never };
    const step = { actionId: 'study', approach: 'study' as const, text: 'estudo', targetIds: [], quote: '', minutes: null, tags: [], condition: null, otherwise: false };
    const v = validateStep(step, env);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.reason).toMatch(/ocupado/);
  });
});

describe('§76 tempo e rotinas pelo motor', () => {
  it('estudar por duas horas passa 120 minutos no relógio do mundo e o relatório vem do motor', () => {
    const c = started('TIME-1');
    const r = play(c, 'Estudo por 2 horas');
    expect(r.campaign.state.time.clock.now - c.state.time.clock.now).toBe(120);
    expect(r.interaction.outcomes[0]?.report.some((l) => l.startsWith('Duração'))).toBe(true);
  });

  it('pausar uma rotina pelo nome usa o comando temporal oficial', () => {
    const c = started('TIME-2', (x) => {
      const t = findTemplate('balanced-student');
      const routines = t ? t.routines.slice(3, 4).map((s, i) => buildRoutine(`rt-${i}`, x.protagonistId, s, x.state.time.clock.now)) : [];
      return { ...x, state: { ...x.state, time: { ...x.state.time, routines: [...x.state.time.routines, ...routines] } } };
    });
    const routine = c.state.time.routines.at(-1);
    expect(routine?.name).toBe('Prática de feitiços');
    if (!routine) return;
    const r = play(c, `Pausar a rotina ${routine.name}`);
    const after = r.campaign.state.time.routines.find((x) => x.id === routine.id);
    expect(after?.status).toBe('paused');
  });
});

describe('§111 idempotência, revisões e salvamentos', () => {
  it('ação escrita contra uma cena antiga é recusada sem perder nada', () => {
    const c = started('IDEM-1');
    const r1 = play(c, 'Observo ao redor');
    const stale = runTurn(r1.campaign, { id: 'velha', mode: 'auto', text: 'Espero', choiceId: null, stateRevision: 0 });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.code).toBe('stale');
  });

  it('o estado narrativo sobrevive a serialização (exportar/importar/checkpoint) sem perda', () => {
    const r = play(started('IDEM-2'), 'Digo "Olá" e observo a sala');
    const back = campaignSchema.parse(JSON.parse(JSON.stringify(r.campaign)));
    expect(back.state.narrative).toEqual(r.campaign.state.narrative);
  });
});

describe('§171 desempenho e limites', () => {
  it('200 turnos seguidos: janelas limitadas e tempo razoável', () => {
    let c = started('PERF-1');
    const texts = ['Observo ao redor', 'Espero em silêncio', 'Conto uma piada', 'Pergunto como foi o dia', 'Digo "Tudo bem?"'];
    const t0 = performance.now();
    for (let i = 0; i < 200; i++) c = play(c, texts[i % texts.length] as string).campaign;
    const ms = performance.now() - t0;
    const st = c.state.narrative!;
    expect(st.scene!.interactions.length).toBeLessThanOrEqual(NarrativeWindows.interactionsPerScene);
    expect(st.processed.length).toBeLessThanOrEqual(NarrativeWindows.processed);
    expect(st.chapter!.bodyLines.length).toBeLessThanOrEqual(NarrativeWindows.bodyLines);
    expect(JSON.stringify(st).length).toBeLessThan(1_500_000);
    expect(ms).toBeLessThan(20_000);
    expect(campaignSchema.safeParse(c).success).toBe(true);
  });
});
