/**
 * Validação das definições da linha temporal (etapa 8 §91). Pura. Roda nos testes e pode rodar
 * sobre definições novas antes de entrarem na biblioteca: ids duplicados, referências a pessoas,
 * objetos, acontecimentos, objetivos e lugares inexistentes, causas circulares, janelas invertidas,
 * alternativas sem id, sorteios apontando para alternativas que não existem.
 */
import { LORE_ENTITIES } from '@/data/lore';
import type { Condition, Effect, HistoricalEventDefinition, InterventionDef } from '@/types/history';
import { hEarliest, hLatest } from './registry';

const LORE_IDS = new Set(LORE_ENTITIES.map((e) => e.id));

export interface DefinitionWorld {
  people: ReadonlySet<string>;
  artifacts: ReadonlySet<string>;
  goals: ReadonlySet<string>;
}

export function validateDefinitions(events: readonly HistoricalEventDefinition[], interventions: readonly InterventionDef[], world: DefinitionWorld): string[] {
  const issues: string[] = [];
  const ids = new Set<string>();
  for (const ev of events) {
    if (ids.has(ev.id)) issues.push(`${ev.id}: id duplicado.`);
    ids.add(ev.id);
  }
  const checkCond = (where: string, c: Condition | undefined) => {
    if (!c) return;
    if ('all' in c) return c.all.forEach((x) => checkCond(where, x));
    if ('any' in c) return c.any.forEach((x) => checkCond(where, x));
    if ('not' in c) return checkCond(where, c.not);
    if ('atLeast' in c) {
      if (c.atLeast > c.of.length) issues.push(`${where}: "pelo menos ${c.atLeast}" com só ${c.of.length} opções.`);
      return c.of.forEach((x) => checkCond(where, x));
    }
    switch (c.k) {
      case 'alive': case 'dead': case 'exists': case 'person':
        if (!world.people.has(c.who)) issues.push(`${where}: pessoa não acompanhada ${c.who}.`);
        break;
      case 'artifact':
        if (!world.artifacts.has(c.id)) issues.push(`${where}: objeto desconhecido ${c.id}.`);
        break;
      case 'event':
        if (!ids.has(c.id)) issues.push(`${where}: acontecimento desconhecido ${c.id}.`);
        break;
      case 'goal':
        if (!world.goals.has(c.id)) issues.push(`${where}: objetivo desconhecido ${c.id}.`);
        break;
      default:
        break;
    }
  };
  const checkEffects = (where: string, effects: readonly Effect[]) => {
    for (const e of effects) {
      if (e.e === 'person' && !world.people.has(e.who)) issues.push(`${where}: efeito em pessoa não acompanhada ${e.who}.`);
      if (e.e === 'artifact' && !world.artifacts.has(e.id)) issues.push(`${where}: efeito em objeto desconhecido ${e.id}.`);
      if (e.e === 'goal' && !world.goals.has(e.id)) issues.push(`${where}: efeito em objetivo desconhecido ${e.id}.`);
      if (e.e === 'person' && e.alive === true) issues.push(`${where}: efeito que ressuscita (proibido).`);
    }
  };
  for (const ev of events) {
    if (hLatest(ev.window.latest) < hEarliest(ev.window.earliest)) issues.push(`${ev.id}: janela termina antes de começar.`);
    if (ev.end && hEarliest(ev.end) < hEarliest(ev.window.earliest)) issues.push(`${ev.id}: termina antes de começar.`);
    for (const c of ev.causes) if (!ids.has(c)) issues.push(`${ev.id}: causa desconhecida ${c}.`);
    for (const p of ev.participants) if (!world.people.has(p.id) && !p.id.startsWith('inst.')) issues.push(`${ev.id}: participante não acompanhado ${p.id}.`);
    if (ev.locationId && !LORE_IDS.has(ev.locationId)) issues.push(`${ev.id}: lugar fora da biblioteca ${ev.locationId}.`);
    if (ev.loreId && !LORE_IDS.has(ev.loreId)) issues.push(`${ev.id}: verbete inexistente ${ev.loreId}.`);
    checkCond(ev.id, ev.conditions);
    checkCond(ev.id, ev.blockers);
    for (const c of ev.consequences) {
      checkEffects(`${ev.id}/${c.id}`, c.effects);
      checkCond(`${ev.id}/${c.id}`, c.when);
    }
    const altIds = new Set<string>();
    for (const a of ev.alternatives ?? []) {
      if (altIds.has(a.id) || a.id === 'canon') issues.push(`${ev.id}: alternativa com id repetido ou reservado (${a.id}).`);
      altIds.add(a.id);
      checkCond(`${ev.id}/${a.id}`, a.conditions);
      for (const c of a.consequences) checkEffects(`${ev.id}/${a.id}/${c.id}`, c.effects);
    }
    if (ev.roll && !altIds.has(ev.roll.elseOutcome)) issues.push(`${ev.id}: sorteio aponta para alternativa inexistente.`);
    if (ev.variance && !altIds.has(ev.variance.outcome)) issues.push(`${ev.id}: variação aponta para alternativa inexistente.`);
    if (ev.roll && (ev.roll.chance <= 0 || ev.roll.chance >= 1)) issues.push(`${ev.id}: chance fora de (0, 1).`);
  }
  // Causas circulares (§91).
  const byId = new Map(events.map((e) => [e.id, e]));
  const state = new Map<string, 1 | 2>();
  const visit = (id: string, path: string[]): void => {
    const s = state.get(id);
    if (s === 2) return;
    if (s === 1) {
      issues.push(`Causa circular: ${[...path, id].join(' → ')}.`);
      return;
    }
    state.set(id, 1);
    for (const c of byId.get(id)?.causes ?? []) visit(c, [...path, id]);
    state.set(id, 2);
  };
  for (const ev of events) visit(ev.id, []);
  const intIds = new Set<string>();
  for (const i of interventions) {
    if (intIds.has(i.id)) issues.push(`${i.id}: intervenção duplicada.`);
    intIds.add(i.id);
    for (const e of i.eventIds) if (!ids.has(e)) issues.push(`${i.id}: acontecimento desconhecido ${e}.`);
    checkCond(i.id, i.requires);
    checkEffects(`${i.id}/sucesso`, i.success.effects);
    checkEffects(`${i.id}/falha`, i.failure.effects);
  }
  return issues;
}
