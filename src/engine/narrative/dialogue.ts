/**
 * DialogueManager / reações (etapa 6, §58–§64). Puro.
 *
 * Quem reage: o alvo primeiro; às vezes mais uma pessoa — nunca todos em toda rodada (§59). A reação
 * vem do temperamento + do tipo de ação + do resultado do motor, sorteada com os números que o
 * próprio motor já sorteou (fluxo `narrative`), então regenerar o texto não muda quem riu ou se
 * irritou. NPCs podem recusar, discordar, ignorar (§62). Nada altera relacionamentos mecânicos.
 */
import { ACTION_REACTION_GROUP, REACTION_LINES, reactionWeights, type ReactionKind } from '@/data/narrative/reactions';
import { SUCCESS_GRADES } from '@/data/rules/narrativeRules';
import type { OutcomeGrade, ScenePerson, StepOutcome } from '@/services/validation/narrativeSchemas';
import { pick } from './text';

export function successOf(grade: OutcomeGrade): boolean | null {
  if (grade === 'automatic' || grade === 'unsupported') return null;
  if (SUCCESS_GRADES.includes(grade)) return true;
  if (grade === 'inconclusive') return null;
  return false;
}

function weighted(list: [ReactionKind, number][], roll: number): ReactionKind {
  const valid = list.filter(([, w]) => w > 0);
  const total = valid.reduce((s, [, w]) => s + w, 0);
  let acc = 0;
  for (const [k, w] of valid) {
    acc += w / total;
    if (roll < acc) return k;
  }
  return (valid.at(-1)?.[0] ?? 'ignores') as ReactionKind;
}

/** Escolhe quem reage (alvo primeiro) usando os sorteios do motor; nunca todos obrigatoriamente. */
export function reactors(present: ScenePerson[], targetIds: string[], rolls: number[]): ScenePerson[] {
  const target = present.filter((p) => targetIds.includes(p.id));
  const others = present.filter((p) => !targetIds.includes(p.id));
  const out = [...target];
  if (out.length === 0 && others[0]) out.push(others[0]);
  // Uma segunda pessoa só reage se o sorteio permitir (≈ 45 %).
  const extra = others.find((p) => !out.includes(p));
  if (extra && (rolls[2] ?? 1) < 0.45) out.push(extra);
  return out.slice(0, 3);
}

export function npcReactions(actionId: string, grade: OutcomeGrade, present: ScenePerson[], targetIds: string[], rolls: number[], key: string): StepOutcome['reactions'] {
  const group = ACTION_REACTION_GROUP[actionId];
  if (!group || present.length === 0) return [];
  const who = reactors(present, targetIds, rolls);
  const success = successOf(grade);
  return who.map((p, i) => {
    const reaction = weighted(reactionWeights(group, p.temperament, success), rolls[i] ?? 0.5);
    const line = pick(REACTION_LINES[reaction], `${key}:${p.id}:${reaction}`).replace(/\{p\}/g, p.name);
    return { personId: p.id, reaction, line: line.slice(0, 400) };
  });
}
