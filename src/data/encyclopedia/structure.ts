/**
 * Estrutura inicial da Enciclopédia. Ainda sem verbetes: o banco de
 * conhecimento (cânone, personagens, feitiços…) começa na etapa 7.
 */
export type SourceTier = 'canon' | 'official-supplement' | 'interpretation' | 'campaign-original';

export const SOURCE_TIERS: ReadonlyArray<{ id: SourceTier; label: string; description: string }> = [
  {
    id: 'canon',
    label: 'Cânone confirmado',
    description: 'Fatos presentes nos sete livros principais da série.',
  },
  {
    id: 'official-supplement',
    label: 'Informação oficial complementar',
    description: 'Materiais oficiais adicionais (livros complementares, textos da autora, roteiros oficiais). Hierarquia detalhada em docs/LORE.md.',
  },
  {
    id: 'interpretation',
    label: 'Interpretação',
    description: 'Deduções coerentes com o cânone para preencher lacunas. Sempre identificadas como tal.',
  },
  {
    id: 'campaign-original',
    label: 'Conteúdo original de campanha',
    description: 'Personagens, locais e eventos criados durante uma campanha. Existem apenas nela.',
  },
];

export interface EncyclopediaCategory {
  id: string;
  label: string;
  description: string;
  entries: number;
  stage: number;
}

export const ENCYCLOPEDIA_CATEGORIES: readonly EncyclopediaCategory[] = [
  { id: 'personagens', label: 'Personagens', description: 'Bruxos, trouxas e figuras históricas.', entries: 0, stage: 7 },
  { id: 'feiticos', label: 'Feitiços', description: 'Encantamentos, azarações, maldições e contrafeitiços.', entries: 0, stage: 11 },
  { id: 'pocoes', label: 'Poções', description: 'Receitas, ingredientes e efeitos.', entries: 0, stage: 15 },
  { id: 'criaturas', label: 'Criaturas', description: 'Seres, feras e espíritos.', entries: 0, stage: 7 },
  { id: 'locais', label: 'Locais', description: 'Castelos, vilarejos, lojas e regiões.', entries: 0, stage: 7 },
  { id: 'objetos', label: 'Objetos mágicos', description: 'Artefatos, varinhas e itens encantados.', entries: 0, stage: 12 },
  { id: 'instituicoes', label: 'Instituições', description: 'Ministério, escolas, Gringotes e organizações.', entries: 0, stage: 17 },
  { id: 'historia', label: 'História', description: 'Eventos e eras do mundo bruxo.', entries: 0, stage: 8 },
];
