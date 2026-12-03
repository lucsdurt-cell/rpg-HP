/**
 * Avaliações especializadas: indicadores DERIVADOS (não são atributos treináveis), cada um
 * com fórmula própria. Rank geral não é multiplicador de combate.
 *
 * Agregação: média de potência p = 0,5  M = (Σ wᵢ·√xᵢ / Σ wᵢ)²  — favorece equilíbrio: um
 * único valor extremo não domina, e componentes ausentes (experiência 0) pesam de verdade.
 * Experiência → escala de atributo por 8·√pontos; conhecimento → teoria + prática das áreas.
 * Sem dados de experiência/conhecimento a confiança é marcada como baixa (nada é inventado).
 */
import type { AttributeId } from '@/types/creationEnums';
import { EvaluationRules } from '@/data/rules/mechanicsRules';
import type { ExperienceCategoryId, KnowledgeAreaId } from '@/data/rules/knowledgeAreas';
import type { EngineCharacter } from './character';
import { attributeView } from './attributes';
import { experienceScore, experienceTotal } from './experience';
import { knowledgeScore } from './knowledge';
import { energyAvailable, energyMax, healthCurrent, healthMax } from './vitals';
import { fatigueProductivity } from './vitals';

export function powerMean(parts: ReadonlyArray<readonly [number, number]>, p = EvaluationRules.powerMeanP): number {
  const wSum = parts.reduce((s, [, w]) => s + w, 0);
  if (wSum <= 0) return 0;
  const m = parts.reduce((s, [x, w]) => s + w * Math.pow(Math.max(0, x), p), 0) / wSum;
  return Math.pow(m, 1 / p);
}

type Component =
  | { kind: 'attr'; id: AttributeId; weight: number }
  | { kind: 'knowledge'; areas: KnowledgeAreaId[]; weight: number; label: string }
  | { kind: 'experience'; categories: ExperienceCategoryId[]; weight: number; label: string };

interface Group {
  id: string;
  label: string;
  weight: number;
  components: Component[];
}

export interface EvaluationDefinition {
  id: string;
  label: string;
  description: string;
  groups: Group[];
}

const attr = (id: AttributeId, weight: number): Component => ({ kind: 'attr', id, weight });

export const EVALUATIONS: readonly EvaluationDefinition[] = [
  {
    id: 'combat', label: 'Capacidade de combate', description: 'Referência comparativa; não prevê o vencedor de um duelo.',
    groups: [
      { id: 'magic', label: 'Capacidades mágicas', weight: 0.3, components: [attr('magicalPower', 0.4), attr('magicalControl', 0.4), attr('magicalReserve', 0.2)] },
      { id: 'physical', label: 'Capacidades físicas', weight: 0.15, components: [attr('perception', 0.4), attr('agility', 0.4), attr('constitution', 0.2)] },
      { id: 'mental', label: 'Capacidades mentais', weight: 0.15, components: [attr('willpower', 0.5), attr('intelligence', 0.3), attr('wisdom', 0.2)] },
      { id: 'technique', label: 'Domínio técnico', weight: 0.2, components: [{ kind: 'knowledge', areas: ['dueling', 'defense', 'charms', 'nonverbal'], weight: 1, label: 'Técnicas de combate' }] },
      { id: 'experience', label: 'Experiência prática', weight: 0.2, components: [{ kind: 'experience', categories: ['dueling', 'risk'], weight: 1, label: 'Duelos e situações de risco' }] },
    ],
  },
  {
    id: 'academic', label: 'Capacidade acadêmica', description: 'Estudo e compreensão teórica.',
    groups: [
      { id: 'mind', label: 'Intelecto', weight: 0.5, components: [attr('intelligence', 0.5), attr('wisdom', 0.25), attr('magicalAffinity', 0.15), attr('willpower', 0.1)] },
      { id: 'knowledge', label: 'Conhecimento', weight: 0.3, components: [{ kind: 'knowledge', areas: ['magical-theory', 'arithmancy', 'runes', 'history-of-magic', 'astronomy', 'charms', 'transfiguration', 'potions', 'herbology'], weight: 1, label: 'Conhecimento acadêmico' }] },
      { id: 'experience', label: 'Experiência acadêmica', weight: 0.2, components: [{ kind: 'experience', categories: ['academic'], weight: 1, label: 'Acadêmica' }] },
    ],
  },
  {
    id: 'research', label: 'Capacidade de pesquisa', description: 'Investigação e produção de conhecimento.',
    groups: [
      { id: 'mind', label: 'Intelecto e observação', weight: 0.5, components: [attr('intelligence', 0.4), attr('wisdom', 0.25), attr('perception', 0.2), attr('magicalControl', 0.15)] },
      { id: 'knowledge', label: 'Conhecimento relevante', weight: 0.25, components: [{ kind: 'knowledge', areas: ['research-methods', 'magical-theory', 'arithmancy', 'runes', 'ancient-magic', 'alchemy'], weight: 1, label: 'Áreas de pesquisa' }] },
      { id: 'experience', label: 'Experiência de pesquisa', weight: 0.25, components: [{ kind: 'experience', categories: ['research'], weight: 1, label: 'Pesquisa' }] },
    ],
  },
  {
    id: 'alchemy', label: 'Capacidade alquímica', description: 'Poções e alquimia (sistemas completos: etapa 10).',
    groups: [
      { id: 'mind', label: 'Precisão e intelecto', weight: 0.5, components: [attr('intelligence', 0.35), attr('perception', 0.3), attr('magicalControl', 0.25), attr('wisdom', 0.1)] },
      { id: 'knowledge', label: 'Conhecimento', weight: 0.3, components: [{ kind: 'knowledge', areas: ['potions', 'alchemy', 'herbology'], weight: 1, label: 'Poções e alquimia' }] },
      { id: 'experience', label: 'Experiência', weight: 0.2, components: [{ kind: 'experience', categories: ['alchemy'], weight: 1, label: 'Alquimia' }] },
    ],
  },
  {
    id: 'social', label: 'Capacidade social', description: 'Comunicação e influência (nunca controle mental).',
    groups: [
      { id: 'presence', label: 'Presença', weight: 0.6, components: [attr('charisma', 0.55), attr('wisdom', 0.25), attr('perception', 0.2)] },
      { id: 'knowledge', label: 'Comunicação', weight: 0.15, components: [{ kind: 'knowledge', areas: ['leadership', 'teaching'], weight: 1, label: 'Liderança e ensino' }] },
      { id: 'experience', label: 'Experiência social', weight: 0.25, components: [{ kind: 'experience', categories: ['social', 'leadership', 'teaching'], weight: 1, label: 'Social' }] },
    ],
  },
  {
    id: 'physical', label: 'Capacidade física', description: 'Corpo, reação e resistência.',
    groups: [
      { id: 'body', label: 'Corpo', weight: 0.75, components: [attr('agility', 0.4), attr('constitution', 0.4), attr('perception', 0.2)] },
      { id: 'experience', label: 'Experiência física', weight: 0.25, components: [{ kind: 'experience', categories: ['physical', 'flying'], weight: 1, label: 'Física e voo' }] },
    ],
  },
  {
    id: 'mental', label: 'Capacidade mental', description: 'Foco, resistência mental e julgamento.',
    groups: [
      { id: 'mind', label: 'Mente', weight: 0.8, components: [attr('intelligence', 0.25), attr('willpower', 0.4), attr('wisdom', 0.2), attr('perception', 0.15)] },
      { id: 'technique', label: 'Técnicas mentais', weight: 0.2, components: [{ kind: 'knowledge', areas: ['mind-magic'], weight: 1, label: 'Magia mental' }] },
    ],
  },
  {
    id: 'channeling', label: 'Capacidade de canalização', description: 'Fluxo e sustentação de energia mágica.',
    groups: [{ id: 'flow', label: 'Fluxo', weight: 1, components: [attr('magicalReserve', 0.45), attr('magicalControl', 0.35), attr('willpower', 0.2)] }],
  },
  {
    id: 'magic-general', label: 'Capacidade mágica geral', description: 'Poder, reserva, controle e afinidade.',
    groups: [{ id: 'magic', label: 'Magia', weight: 1, components: [attr('magicalPower', 0.3), attr('magicalReserve', 0.2), attr('magicalControl', 0.3), attr('magicalAffinity', 0.2)] }],
  },
];

export interface EvaluationResult {
  id: string;
  label: string;
  description: string;
  value: number;
  confidence: 'low' | 'medium' | 'high';
  groups: Array<{ id: string; label: string; value: number; weight: number }>;
  missingData: string[];
}

export interface EvaluateOptions {
  /** consolidated: capacidade intrínseca; effective: inclui modificadores, equipamentos e fadiga. */
  basis: 'consolidated' | 'effective';
}

export function evaluate(c: Pick<EngineCharacter, 'traits' | 'mechanics'>, def: EvaluationDefinition, opts: EvaluateOptions = { basis: 'consolidated' }): EvaluationResult {
  const missing: string[] = [];
  let dataComponents = 0;
  let presentData = 0;
  const groups = def.groups.map((g) => {
    const parts = g.components.map((comp): readonly [number, number] => {
      if (comp.kind === 'attr') {
        const v = attributeView(c, comp.id, { includeFatigue: opts.basis === 'effective' });
        return [opts.basis === 'effective' ? v.effective : v.consolidated, comp.weight];
      }
      dataComponents += 1;
      if (comp.kind === 'knowledge') {
        const recs = c.mechanics.knowledge.filter((r) => comp.areas.includes(r.area));
        const score = Math.sqrt(recs.reduce((s, r) => s + knowledgeScore(r) ** 2, 0)) * EvaluationRules.knowledgeScale;
        if (score > 0) presentData += 1;
        else missing.push(comp.label);
        return [score, comp.weight];
      }
      const pts = experienceTotal(c.mechanics.experience, comp.categories);
      if (pts > 0) presentData += 1;
      else missing.push(comp.label);
      return [experienceScore(pts), comp.weight];
    });
    return { id: g.id, label: g.label, value: powerMean(parts), weight: g.weight };
  });
  const value = powerMean(groups.map((g) => [g.value, g.weight] as const));
  const confidence = dataComponents === 0 ? 'high' : presentData === 0 ? 'low' : presentData < dataComponents ? 'medium' : 'high';
  return { id: def.id, label: def.label, description: def.description, value, confidence, groups, missingData: missing };
}

export const evaluateAll = (c: Pick<EngineCharacter, 'traits' | 'mechanics'>, opts?: EvaluateOptions) => EVALUATIONS.map((d) => evaluate(c, d, opts));

export interface CombatReadiness {
  intrinsic: number;
  readiness: number;
  conditionFactor: number;
  notes: string[];
  confidence: EvaluationResult['confidence'];
}

/**
 * Capacidade intrínseca (desenvolvimento consolidado) × prontidão atual (efetivos com
 * equipamentos e fadiga, × energia e saúde). Equipamentos nunca alteram atributos naturais.
 */
export function combatReadiness(c: Pick<EngineCharacter, 'traits' | 'mechanics'>): CombatReadiness {
  const def = EVALUATIONS.find((d) => d.id === 'combat');
  if (!def) throw new Error('Avaliação de combate ausente');
  const intrinsic = evaluate(c, def, { basis: 'consolidated' });
  const current = evaluate(c, def, { basis: 'effective' });
  const eRatio = energyAvailable(c.mechanics) / Math.max(1e-9, energyMax(c));
  const hRatio = healthCurrent(c.mechanics) / Math.max(1e-9, healthMax(c));
  const energyFactor = 0.5 + 0.5 * Math.min(1, eRatio);
  const healthFactor = 0.3 + 0.7 * Math.min(1, hRatio);
  const fatigueFactor = fatigueProductivity(c.mechanics, { physical: 1, mental: 1, magical: 1 }).factor;
  const conditionFactor = energyFactor * healthFactor * Math.max(0.5, fatigueFactor);
  const notes: string[] = [];
  if (eRatio < 0.35) notes.push('Energia baixa reduz a prontidão.');
  if (hRatio < 0.75) notes.push('Ferimentos reduzem a prontidão.');
  if (fatigueFactor < 1) notes.push('Fadiga reduz a prontidão.');
  return { intrinsic: intrinsic.value, readiness: current.value * conditionFactor, conditionFactor, notes, confidence: intrinsic.confidence };
}

/** Potência bruta (poder com reserva) — distinta da eficiência por controle. */
export const rawPotency = (c: Pick<EngineCharacter, 'traits' | 'mechanics'>) =>
  powerMean([[attributeView(c, 'magicalPower').consolidated, 0.75], [attributeView(c, 'magicalReserve').consolidated, 0.25]]);
