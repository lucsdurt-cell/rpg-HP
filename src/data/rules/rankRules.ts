/**
 * Ranks gerais do sistema ORIGINAL deste RPG (não são classificações oficiais de Harry Potter).
 * O patamar numérico vem da soma dos atributos consolidados; ranks B+ exigem também requisitos
 * qualitativos com caminhos alternativos (pesquisa, combate, ensino...). Configurável e versionado.
 */
import type { ExperienceCategoryId, KnowledgeAreaId } from './knowledgeAreas';

export const RANK_RULES_VERSION = '1.0.0';

export const RANK_IDS = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'EX'] as const;
export type RankId = (typeof RANK_IDS)[number];

export const RANK_THRESHOLDS: Record<RankId, number> = {
  E: 12, D: 600, C: 1200, B: 2400, A: 4000, S: 6000, SS: 10_000, SSS: 18_000, EX: 35_000,
};

export const RANK_MEANING: Record<RankId, string> = {
  E: 'Iniciante', D: 'Aprendiz desenvolvido', C: 'Bruxo competente', B: 'Bruxo avançado', A: 'Bruxo extraordinário',
  S: 'Bruxo excepcional', SS: 'Bruxo lendário', SSS: 'Bruxo de capacidade raríssima', EX: 'Além dos parâmetros convencionais',
};

export const KNOWLEDGE_STAGE_IDS = ['exposure', 'comprehension', 'practice', 'consolidated', 'consistent', 'mastery'] as const;
export type KnowledgeStageId = (typeof KNOWLEDGE_STAGE_IDS)[number];

export const EVIDENCE_KIND_IDS = ['achievement', 'mastery', 'publication', 'validation'] as const;
export const EVIDENCE_LEVEL_IDS = ['notable', 'advanced', 'exceptional', 'extraordinary', 'rare-magnitude', 'beyond-conventional'] as const;
export type EvidenceKind = (typeof EVIDENCE_KIND_IDS)[number];
export type EvidenceLevel = (typeof EVIDENCE_LEVEL_IDS)[number];

export type RankCondition =
  | { type: 'knowledge'; minStage: KnowledgeStageId; minCount: number; areas?: KnowledgeAreaId[]; label: string }
  | { type: 'experience'; minPoints: number; categories?: ExperienceCategoryId[]; label: string }
  | { type: 'evidence'; kind: EvidenceKind; minLevel: EvidenceLevel; minCount: number; areas?: KnowledgeAreaId[]; label: string };

export interface QualitativePath {
  id: string;
  label: string;
  conditions: RankCondition[];
}

export interface RankRequirement {
  rank: RankId;
  description: string;
  /** Basta cumprir UM caminho. Lista vazia = só requisito numérico. */
  paths: QualitativePath[];
}

const pathAreas: Record<string, { label: string; areas: KnowledgeAreaId[]; categories: ExperienceCategoryId[] }> = {
  research: { label: 'Pesquisa', areas: ['research-methods', 'magical-theory', 'arithmancy', 'runes', 'ancient-magic'], categories: ['research', 'academic'] },
  combat: { label: 'Combate', areas: ['dueling', 'defense', 'charms', 'nonverbal'], categories: ['dueling', 'risk'] },
  alchemy: { label: 'Alquimia e poções', areas: ['alchemy', 'potions', 'herbology'], categories: ['alchemy', 'research'] },
  teaching: { label: 'Ensino', areas: ['teaching', 'leadership', 'magical-theory'], categories: ['teaching', 'leadership'] },
  invention: { label: 'Invenção', areas: ['artificery', 'runes', 'arithmancy', 'charms'], categories: ['invention', 'research'] },
  healing: { label: 'Cura', areas: ['healing', 'potions', 'herbology'], categories: ['healing', 'risk'] },
  enchantment: { label: 'Encantamentos', areas: ['charms', 'transfiguration', 'ancient-magic'], categories: ['magical-practice', 'research'] },
  knowledge: { label: 'Conhecimento mágico', areas: ['magical-theory', 'history-of-magic', 'ancient-magic', 'astronomy', 'mind-magic'], categories: ['academic', 'research'] },
};

const advancedPaths = (minStage: KnowledgeStageId, minCount: number, minExp: number): QualitativePath[] => [
  ...Object.entries(pathAreas).map(([id, p]) => ({
    id,
    label: p.label,
    conditions: [
      { type: 'knowledge' as const, minStage, minCount, areas: p.areas, label: `${minCount} área(s) de ${p.label.toLowerCase()} em estágio "${minStage}"` },
      { type: 'experience' as const, minPoints: minExp, categories: p.categories, label: `${minExp} pontos de experiência relacionada` },
    ],
  })),
  {
    id: 'multidisciplinary',
    label: 'Desenvolvimento multidisciplinar',
    conditions: [
      { type: 'knowledge', minStage, minCount: minCount + 2, label: `${minCount + 2} áreas quaisquer em estágio "${minStage}"` },
      { type: 'experience', minPoints: Math.round(minExp * 1.3), label: `${Math.round(minExp * 1.3)} pontos de experiência variada` },
    ],
  },
];

const evidencePath = (id: string, label: string, conditions: RankCondition[]): QualitativePath => ({ id, label, conditions });

export const RANK_REQUIREMENTS: readonly RankRequirement[] = [
  { rank: 'E', description: 'Somente patamar numérico.', paths: [] },
  { rank: 'D', description: 'Somente patamar numérico.', paths: [] },
  { rank: 'C', description: 'Somente patamar numérico.', paths: [] },
  {
    rank: 'B',
    description: 'Desenvolvimento prático comprovado e conhecimento consolidado em pelo menos uma área.',
    paths: [
      evidencePath('foundation', 'Base consolidada', [
        { type: 'knowledge', minStage: 'consolidated', minCount: 1, label: '1 área de conhecimento consolidada' },
        { type: 'experience', minPoints: 60, label: '60 pontos de experiência prática' },
      ]),
    ],
  },
  { rank: 'A', description: 'Domínio avançado em áreas do perfil do personagem e experiência significativa.', paths: advancedPaths('consistent', 2, 400) },
  {
    rank: 'S',
    description: 'Maestria excepcional em uma ou mais áreas e histórico de realizações compatíveis.',
    paths: [
      evidencePath('mastery-achievements', 'Maestria com realizações', [
        { type: 'knowledge', minStage: 'mastery', minCount: 1, label: '1 área em maestria' },
        { type: 'evidence', kind: 'achievement', minLevel: 'exceptional', minCount: 2, label: '2 realizações excepcionais verificadas' },
      ]),
    ],
  },
  {
    rank: 'SS',
    description: 'Realizações extraordinárias e domínio consolidado de conhecimentos complexos.',
    paths: [
      evidencePath('extraordinary', 'Realizações extraordinárias', [
        { type: 'knowledge', minStage: 'mastery', minCount: 2, label: '2 áreas em maestria' },
        { type: 'evidence', kind: 'achievement', minLevel: 'extraordinary', minCount: 2, label: '2 realizações extraordinárias verificadas' },
        { type: 'evidence', kind: 'mastery', minLevel: 'exceptional', minCount: 1, label: '1 evidência de maestria excepcional' },
      ]),
    ],
  },
  {
    rank: 'SSS',
    description: 'Realizações de magnitude raríssima.',
    paths: [
      evidencePath('rare-magnitude', 'Magnitude raríssima', [
        { type: 'knowledge', minStage: 'mastery', minCount: 3, label: '3 áreas em maestria' },
        { type: 'evidence', kind: 'achievement', minLevel: 'rare-magnitude', minCount: 1, label: '1 realização de magnitude raríssima' },
      ]),
    ],
  },
  {
    rank: 'EX',
    description: 'Evidências excepcionais de superação dos parâmetros convencionais, com validação rigorosa.',
    paths: [
      evidencePath('beyond', 'Além dos parâmetros', [
        { type: 'evidence', kind: 'validation', minLevel: 'beyond-conventional', minCount: 1, label: '1 validação rigorosa além dos parâmetros convencionais' },
        { type: 'evidence', kind: 'achievement', minLevel: 'rare-magnitude', minCount: 2, label: '2 realizações de magnitude raríssima' },
      ]),
    ],
  },
];
