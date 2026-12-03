/**
 * Comparação entre personagens com níveis de informação. Nunca prevê vitória: descreve
 * vantagens e desvantagens e lembra que o confronto depende de circunstâncias não avaliadas.
 * Para o jogador, dados do outro personagem são mascarados conforme o que o protagonista sabe.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { attributeView, consolidatedTotal } from './attributes';
import type { EngineCharacter } from './character';
import { evaluateAll } from './evaluation';
import { experienceTotal } from './experience';
import { rankView } from './ranks';
import { actionCost } from './actions';
import { GENERIC_ACTIONS } from '@/data/rules/genericActions';
import { DEFAULT_ACTION_PARAMS } from './actions';
import { energyAvailable, energyMax } from './vitals';

export const INFO_LEVELS = ['unknown', 'estimate', 'partial', 'known', 'detailed'] as const;
export type InfoLevel = (typeof INFO_LEVELS)[number];
export const INFO_LEVEL_LABEL: Record<InfoLevel, string> = {
  unknown: 'Desconhecido', estimate: 'Estimativa', partial: 'Parcialmente conhecido', known: 'Conhecido', detailed: 'Avaliação detalhada',
};

/** Faixa aproximada (estimativa): limites da escala de referência que contêm o valor. */
const BANDS = [0, 10, 25, 50, 100, 200, 400, 800, 1200, 2000, 5000, 10_000, 100_000];
export function band(value: number): string {
  for (let i = 1; i < BANDS.length; i += 1) {
    const hi = BANDS[i] ?? Infinity;
    if (value < hi) return `≈ ${(BANDS[i - 1] ?? 0).toLocaleString('pt-BR')}–${hi.toLocaleString('pt-BR')}`;
  }
  return '≈ acima de 100.000';
}

export type Displayed = { kind: 'value'; value: number } | { kind: 'band'; text: string } | { kind: 'hidden' };

const show = (value: number, level: InfoLevel, category: 'attribute' | 'evaluation' | 'condition'): Displayed => {
  if (level === 'unknown') return { kind: 'hidden' };
  if (level === 'estimate') return category === 'condition' ? { kind: 'hidden' } : { kind: 'band', text: band(value) };
  if (level === 'partial') return category === 'evaluation' ? { kind: 'band', text: band(value) } : category === 'attribute' ? { kind: 'band', text: band(value) } : { kind: 'hidden' };
  if (level === 'known') return category === 'condition' ? { kind: 'hidden' } : { kind: 'value', value };
  return { kind: 'value', value };
};

export interface ComparisonRow {
  id: string;
  label: string;
  a: Displayed;
  b: Displayed;
}

export interface Comparison {
  infoLevel: InfoLevel;
  rows: ComparisonRow[];
  advantagesA: string[];
  advantagesB: string[];
  summary: string;
  disclaimer: string;
}

/**
 * Compara A (sempre conhecido: o próprio protagonista ou visão administrativa) com B
 * no nível de informação indicado. Vantagens só são citadas quando B é ao menos "conhecido".
 */
export function compareCharacters(a: EngineCharacter, b: EngineCharacter, infoLevel: InfoLevel = 'detailed'): Comparison {
  const rows: ComparisonRow[] = [];
  const total = (c: EngineCharacter) => consolidatedTotal(c);
  rows.push({ id: 'total', label: 'Total de atributos', a: { kind: 'value', value: total(a) }, b: show(total(b), infoLevel, 'attribute') });
  for (const id of ATTRIBUTE_IDS) {
    rows.push({
      id, label: ATTRIBUTE_INFO[id].label,
      a: { kind: 'value', value: Math.floor(attributeView(a, id).consolidated) },
      b: show(Math.floor(attributeView(b, id).consolidated), infoLevel, 'attribute'),
    });
  }
  const evA = evaluateAll(a);
  const evB = evaluateAll(b);
  evA.forEach((e, i) => rows.push({ id: `ev:${e.id}`, label: e.label, a: { kind: 'value', value: Math.round(e.value) }, b: show(Math.round(evB[i]?.value ?? 0), infoLevel, 'evaluation') }));
  rows.push({ id: 'exp', label: 'Experiência total', a: { kind: 'value', value: Math.floor(experienceTotal(a.mechanics.experience)) }, b: show(Math.floor(experienceTotal(b.mechanics.experience)), infoLevel, 'evaluation') });
  rows.push({
    id: 'energy', label: 'Energia disponível (%)',
    a: { kind: 'value', value: Math.round((100 * energyAvailable(a.mechanics)) / energyMax(a)) },
    b: show(Math.round((100 * energyAvailable(b.mechanics)) / energyMax(b)), infoLevel, 'condition'),
  });

  const advantagesA: string[] = [];
  const advantagesB: string[] = [];
  const canJudge = infoLevel === 'known' || infoLevel === 'detailed';
  if (canJudge) {
    const cmp = (label: string, va: number, vb: number, threshold = 1.15) => {
      if (va > vb * threshold) advantagesA.push(label);
      else if (vb > va * threshold) advantagesB.push(label);
    };
    const v = (c: EngineCharacter, id: AttributeId) => attributeView(c, id).consolidated;
    cmp('Maior poder bruto', v(a, 'magicalPower'), v(b, 'magicalPower'));
    cmp('Maior reserva de energia', v(a, 'magicalReserve'), v(b, 'magicalReserve'));
    cmp('Maior controle e precisão', v(a, 'magicalControl'), v(b, 'magicalControl'));
    const sample = GENERIC_ACTIONS[1] ?? GENERIC_ACTIONS[0];
    if (sample) {
      const ca = actionCost(sample, attributeView(a, 'magicalControl').effective, DEFAULT_ACTION_PARAMS).total;
      const cb = actionCost(sample, attributeView(b, 'magicalControl').effective, DEFAULT_ACTION_PARAMS).total;
      cmp('Menor gasto de energia por técnica', cb, ca, 1.05);
    }
    cmp('Mais experiência de combate', experienceTotal(a.mechanics.experience, ['dueling', 'risk']) + 1e-9, experienceTotal(b.mechanics.experience, ['dueling', 'risk']) + 1e-9);
    cmp('Maior capacidade física', v(a, 'agility') + v(a, 'constitution'), v(b, 'agility') + v(b, 'constitution'));
    cmp('Maior capacidade intelectual', v(a, 'intelligence') + v(a, 'wisdom'), v(b, 'intelligence') + v(b, 'wisdom'));
  }
  const ra = rankView(a).consolidated;
  const rb = rankView(b).consolidated;
  let summary: string;
  if (!canJudge) summary = 'Informações insuficientes para comparar com segurança.';
  else if (advantagesA.length && advantagesB.length)
    summary = `${a.name} possui vantagem em: ${advantagesA.join(', ').toLowerCase()}; ${b.name} possui vantagem em: ${advantagesB.join(', ').toLowerCase()}.`;
  else if (advantagesA.length) summary = `${a.name} possui vantagens em: ${advantagesA.join(', ').toLowerCase()}.`;
  else if (advantagesB.length) summary = `${b.name} possui vantagens em: ${advantagesB.join(', ').toLowerCase()}.`;
  else summary = 'Perfis equivalentes nas medidas disponíveis.';
  if (canJudge && ra !== rb) summary += ` Ranks gerais ${ra} e ${rb} medem desenvolvimento global, não poder de combate.`;
  return {
    infoLevel,
    rows,
    advantagesA,
    advantagesB,
    summary,
    disclaimer: 'Nenhuma previsão de vitória: o resultado de um confronto depende de estratégia, técnicas, circunstâncias e decisões ainda não avaliadas.',
  };
}
