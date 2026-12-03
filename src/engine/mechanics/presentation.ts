/**
 * Modelos de exibição do motor (ficha, condições, histórico). A interface só mostra estes
 * dados prontos; nenhuma regra é calculada em componentes.
 */
import { ATTRIBUTE_IDS, type AttributeId } from '@/types/creationEnums';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { ATTRIBUTE_DESCRIPTIONS, scaleLabel } from '@/data/rules/attributeInfo';
import { findActivity } from '@/data/rules/activities';
import { RANK_MEANING, RANK_THRESHOLDS, type RankId } from '@/data/rules/rankRules';
import { KNOWLEDGE_AREA_LABEL, EXPERIENCE_CATEGORY_LABEL } from '@/data/rules/knowledgeAreas';
import { talentMechanics } from '@/data/rules/talentEffects';
import { TALENTS } from '@/data/creation/talents';
import type { ProgressionEvent } from '@/services/validation/mechanicsSchemas';
import { attributeView, consolidatedTotal, effectiveTotal, FATIGUE_KINDS, fatigueValue } from './attributes';
import { capabilities, potentialCeiling, type EngineCharacter } from './character';
import { combatReadiness, evaluateAll } from './evaluation';
import { experienceTotal } from './experience';
import { knowledgeStage, KNOWLEDGE_STAGE_LABEL, practicePoints, theoryPoints } from './knowledge';
import { rankView, type RankView } from './ranks';
import {
  energyAvailable,
  energyCurrent,
  energyMax,
  energyReserved,
  energyState,
  ENERGY_STATE_LABEL,
  FATIGUE_STATE_LABEL,
  fatigueStateOf,
  HEALTH_STATE_LABEL,
  healthCurrent,
  healthMax,
  healthState,
  overallFatigueState,
} from './vitals';

export const fmt = (n: number, digits = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export interface ModifierRow {
  id: string;
  label: string;
  kind: string;
  effect: string;
  duration: string;
}

const KIND_LABEL: Record<string, string> = {
  permanent: 'Permanente', temporary: 'Temporário', conditional: 'Condicional', equipment: 'Equipamento', potion: 'Poção', enchantment: 'Encantamento',
  injury: 'Ferimento', fatigue: 'Fadiga', environment: 'Ambiente', talent: 'Talento', training: 'Treino', deconditioning: 'Perda de condicionamento',
};

function modifierRows(c: EngineCharacter, target: string): ModifierRow[] {
  return c.mechanics.modifiers
    .filter((m) => m.target === target && m.status === 'active')
    .map((m) => ({
      id: m.id,
      label: m.label || m.sourceId,
      kind: KIND_LABEL[m.kind] ?? m.kind,
      effect:
        m.operation === 'multiply' ? `× ${fmt(Math.pow(m.value, m.stacks), 2)}` : m.operation === 'min' ? `mínimo ${fmt(m.value)}` : m.operation === 'max' ? `máximo ${fmt(m.value)}`
          : m.operation === 'override' ? `= ${fmt(m.value)}` : `${m.operation === 'subtract' || m.value < 0 ? '−' : '+'}${fmt(Math.abs(m.value * m.stacks), 1)}`,
      duration: m.remainingHours === null ? 'Até ser removido' : `${fmt(m.remainingHours, 1)} h de jogo`,
    }));
}

export interface AttributeRow {
  id: AttributeId;
  label: string;
  summary: string;
  influences: string[];
  notes: string;
  initial: number;
  base: number;
  fraction: number;
  fractionText: string;
  effective: number;
  consolidated: number;
  permanentModifier: number;
  temporaryModifier: number;
  fatiguePenalty: number | null;
  pendingEffort: number;
  ceiling: number | null;
  ceilingText: string;
  atCeiling: boolean;
  scale: string;
  modifiers: ModifierRow[];
  activities: string[];
  recent: Array<{ label: string; value: number }>;
}

export function attributeRows(c: EngineCharacter): AttributeRow[] {
  const snaps = c.mechanics.history.snapshots;
  return ATTRIBUTE_IDS.map((id) => {
    const v = attributeView(c, id);
    const d = ATTRIBUTE_DESCRIPTIONS[id];
    const recent = snaps.slice(-6).map((s, i, arr) => ({ label: i === arr.length - 1 ? 'Atual' : `#${s.seq}`, value: s.values[id] ?? 0 }));
    return {
      id,
      label: ATTRIBUTE_INFO[id].label,
      summary: d.summary,
      influences: d.influences,
      notes: d.notes,
      initial: v.initial,
      base: v.whole,
      fraction: v.fraction,
      fractionText: `${fmt(v.fraction, 2)} para o próximo ponto`,
      effective: Math.floor(v.effective + 1e-9),
      consolidated: Math.floor(v.consolidated + 1e-9),
      permanentModifier: v.permanent,
      temporaryModifier: v.temporary,
      fatiguePenalty: v.fatigueMultiplier < 1 ? 1 - v.fatigueMultiplier : null,
      pendingEffort: v.pendingEffort,
      ceiling: v.ceiling,
      ceilingText: v.ceiling === null ? 'Sem teto artificial' : `Limite natural ${fmt(v.ceiling)}`,
      atCeiling: v.atCeiling,
      scale: scaleLabel(v.whole),
      modifiers: modifierRows(c, id),
      activities: d.developedBy.map((a) => findActivity(a)?.name ?? a),
      recent,
    };
  });
}

export interface RankPanelView extends RankView {
  meaning: string;
  numericMeaning: string;
  thresholdText: string;
}

export function rankPanel(c: EngineCharacter): RankPanelView {
  const r = rankView(c);
  return {
    ...r,
    meaning: RANK_MEANING[r.consolidated],
    numericMeaning: RANK_MEANING[r.numeric],
    thresholdText: r.next ? `${fmt(r.total)} de ${fmt(RANK_THRESHOLDS[r.next])} (patamar ${r.next})` : 'Patamar máximo da escala',
  };
}

export interface VitalsView {
  health: { current: number; max: number; state: string };
  energy: { current: number; max: number; reserved: number; available: number; state: string };
  fatigue: Array<{ id: string; label: string; value: number; state: string }>;
  overall: string;
  injuries: Array<{ id: string; label: string }>;
  conditions: ModifierRow[];
  sustained: Array<{ id: string; label: string; energy: number }>;
  recovery: string[];
}

const FATIGUE_LABEL = { physical: 'Fadiga física', mental: 'Fadiga mental', magical: 'Fadiga mágica' } as const;
const SEVERITY = { minor: 'leve', moderate: 'moderado', severe: 'grave', critical: 'crítico' } as const;

export function vitalsView(c: EngineCharacter): VitalsView {
  const m = c.mechanics;
  const eMax = energyMax(c);
  const hMax = healthMax(c);
  const fatigue = FATIGUE_KINDS.map((k) => ({ id: k, label: FATIGUE_LABEL[k], value: fatigueValue(m, k), state: FATIGUE_STATE_LABEL[fatigueStateOf(fatigueValue(m, k))] }));
  const recovery: string[] = [];
  if (energyAvailable(m) < eMax * 0.6) recovery.push('Energia mágica abaixo de 60%: descanso ou sono recupera a reserva.');
  if (healthCurrent(m) < hMax * 0.75) recovery.push('Saúde reduzida: requer recuperação (ferimentos graves limitam a cura natural).');
  if (fatigue.some((f) => f.value >= 40)) recovery.push('Fadiga elevada reduz produtividade e valores efetivos: sono é a recuperação mais eficiente.');
  if (recovery.length === 0) recovery.push('Nenhuma recuperação necessária no momento.');
  return {
    health: { current: healthCurrent(m), max: hMax, state: HEALTH_STATE_LABEL[healthState(c)] },
    energy: { current: energyCurrent(m), max: eMax, reserved: energyReserved(m), available: energyAvailable(m), state: ENERGY_STATE_LABEL[energyState(c)] },
    fatigue,
    overall: FATIGUE_STATE_LABEL[overallFatigueState(m)],
    injuries: m.vitals.injuries.map((i) => ({ id: i.id, label: `${i.description} (${SEVERITY[i.severity]})` })),
    conditions: m.modifiers.filter((x) => x.status === 'active' && x.kind !== 'permanent' && x.kind !== 'talent').map((x) => modifierRows(c, x.target).find((r) => r.id === x.id)).filter((x): x is ModifierRow => !!x),
    sustained: m.vitals.sustained.map((s) => ({ id: s.id, label: s.label, energy: s.energyCenti / 100 })),
    recovery,
  };
}

export interface OverviewView {
  total: number;
  effectiveTotal: number;
  potentialLabel: string;
  potentialDetail: string;
  learningSpeed: number;
  talents: Array<{ id: string; label: string; status: string; effects: string[] }>;
  capabilities: string[];
  knowledge: Array<{ id: string; label: string; stage: string; theory: number; practice: number }>;
  experience: Array<{ id: string; label: string; points: number }>;
}

const POTENTIAL_LABEL: Record<string, string> = {
  limited: 'Limitado', common: 'Comum', elevated: 'Elevado', exceptional: 'Excepcional', unlimited: 'Ilimitado', custom: 'Personalizado',
};

export function overview(c: EngineCharacter, opts: { hideUnknownTalents: boolean; knownTalentIds?: ReadonlySet<string> } = { hideUnknownTalents: true }): OverviewView {
  const ceiling = potentialCeiling(c.traits.potential);
  const byCategory = new Map<string, number>();
  for (const e of c.mechanics.experience) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.pointsCenti / 100);
  return {
    total: consolidatedTotal(c),
    effectiveTotal: effectiveTotal(c),
    potentialLabel: POTENTIAL_LABEL[c.traits.potential.tier] ?? c.traits.potential.tier,
    potentialDetail:
      ceiling === null
        ? 'Sem teto artificial: continua podendo evoluir, com retornos decrescentes (nunca crescimento exponencial).'
        : `Limite natural de ${fmt(ceiling)} por atributo; o avanço desacelera perto dele. Sorte segue regras próprias.`,
    learningSpeed: c.mechanics.learningSpeed,
    talents: c.traits.talents
      .filter((t) => !opts.hideUnknownTalents || t.source !== 'hidden-random' || opts.knownTalentIds?.has(t.definitionId))
      .map((t) => {
        const def = TALENTS.find((x) => x.id === t.definitionId);
        const mech = talentMechanics(t.definitionId);
        const status =
          t.source === 'custom' ? 'Efeito pendente de validação' : t.manifestation === 'latent' ? 'Latente: sem efeito até se manifestar'
            : mech?.status === 'structured' ? (t.manifestation === 'emerging' ? 'Emergente: metade do efeito' : 'Efeitos ativos') : `Efeitos na etapa ${mech?.futureStage ?? def?.effectsStage ?? '?'}`;
        return { id: t.definitionId, label: def?.name ?? 'Talento personalizado', status, effects: (mech?.effects ?? []).map((e) => e.note) };
      }),
    capabilities: capabilities(c.traits),
    knowledge: c.mechanics.knowledge.map((r) => ({
      id: r.id, label: `${KNOWLEDGE_AREA_LABEL[r.area]} — ${r.subject}`, stage: KNOWLEDGE_STAGE_LABEL[knowledgeStage(r)], theory: theoryPoints(r), practice: practicePoints(r),
    })),
    experience: [...byCategory.entries()].map(([k, v]) => ({ id: k, label: EXPERIENCE_CATEGORY_LABEL[k as keyof typeof EXPERIENCE_CATEGORY_LABEL] ?? k, points: v })),
  };
}

export interface EvaluationRow {
  id: string;
  label: string;
  description: string;
  value: number;
  confidence: string;
  missing: string[];
}

const CONFIDENCE_LABEL = { low: 'Confiança baixa (faltam dados)', medium: 'Confiança média', high: 'Confiança alta' } as const;

export function evaluationRows(c: EngineCharacter): { rows: EvaluationRow[]; combat: ReturnType<typeof combatReadiness> } {
  return {
    rows: evaluateAll(c).map((e) => ({ id: e.id, label: e.label, description: e.description, value: Math.round(e.value), confidence: CONFIDENCE_LABEL[e.confidence], missing: e.missingData })),
    combat: combatReadiness(c),
  };
}

export interface HistorySeries {
  id: string;
  label: string;
  points: Array<{ x: number; y: number; label: string }>;
}

/** Séries do histórico (no máximo ~120 pontos: o estado já guarda instantâneos reduzidos). */
export function historySeries(c: EngineCharacter): { total: HistorySeries; attributes: HistorySeries[]; growth: Array<{ id: AttributeId; label: string; initial: number; current: number; growth: number }> } {
  const snaps = c.mechanics.history.snapshots;
  const label = (s: (typeof snaps)[number]) => (s.date ? `${s.date.day}/${s.date.month}/${s.date.year} · #${s.seq}` : `Operação #${s.seq}`);
  const total: HistorySeries = {
    id: 'total', label: 'Total geral',
    points: snaps.map((s, i) => ({ x: i, y: ATTRIBUTE_IDS.reduce((sum, a) => sum + (s.values[a] ?? 0), 0), label: label(s) })),
  };
  const attributes = ATTRIBUTE_IDS.map((a) => ({ id: a, label: ATTRIBUTE_INFO[a].label, points: snaps.map((s, i) => ({ x: i, y: s.values[a] ?? 0, label: label(s) })) }));
  const first = snaps[0];
  const growth = ATTRIBUTE_IDS.map((a) => {
    const initial = first?.values[a] ?? c.traits.initialAttributes[a];
    const current = attributeView(c, a).whole;
    return { id: a, label: ATTRIBUTE_INFO[a].label, initial, current, growth: current - initial };
  });
  return { total, attributes, growth };
}

const EVENT_LABEL: Partial<Record<ProgressionEvent['type'], string>> = {
  'attribute-developed': 'Atributo desenvolvido', 'numeric-tier-reached': 'Novo patamar numérico', 'rank-consolidated': 'Rank consolidado',
  'limit-reached': 'Limite atingido', 'training-completed': 'Treino concluído', 'training-failed': 'Treino com falha', 'energy-consumed': 'Energia consumida',
  'energy-recovered': 'Energia recuperada', 'fatigue-accumulated': 'Fadiga acumulada', 'fatigue-reduced': 'Fadiga reduzida', 'modifier-applied': 'Modificador aplicado',
  'modifier-removed': 'Modificador removido', 'modifier-expired': 'Modificador expirado', 'knowledge-consolidated': 'Conhecimento consolidado',
  'progress-consolidated': 'Progresso consolidado', 'experience-recorded': 'Experiência registrada', 'rules-changed': 'Regras alteradas', injury: 'Ferimento',
  'action-performed': 'Ação mágica', 'period-summary': 'Resumo de período', 'luck-shift': 'Variação de sorte', 'evidence-registered': 'Evidência registrada',
  'talent-manifested': 'Talento manifestado', deconditioning: 'Perda de condicionamento',
};

export function recentEvents(c: EngineCharacter, limit = 12) {
  return c.mechanics.events
    .slice(-limit)
    .reverse()
    .map((e) => ({ id: e.id, label: EVENT_LABEL[e.type] ?? e.type, reason: e.reason, count: e.count, date: e.worldDate ? `${e.worldDate.day}/${e.worldDate.month}/${e.worldDate.year}` : null }));
}

export const rankThresholdRows = () =>
  (Object.entries(RANK_THRESHOLDS) as Array<[RankId, number]>).map(([id, min]) => ({ id, min, meaning: RANK_MEANING[id] }));

export const totalExperience = (c: EngineCharacter) => experienceTotal(c.mechanics.experience);
