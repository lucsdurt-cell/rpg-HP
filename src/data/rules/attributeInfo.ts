/** Explicações acessíveis dos 12 atributos fundamentais e escala de referência (game design). */
import type { AttributeId } from '@/types/creationEnums';

export interface AttributeDescription {
  summary: string;
  influences: string[];
  notes: string;
  /** Atividades típicas que desenvolvem o atributo (ids de data/rules/activities.ts). */
  developedBy: string[];
}

export const ATTRIBUTE_DESCRIPTIONS: Record<AttributeId, AttributeDescription> = {
  magicalPower: {
    summary: 'Capacidade de produzir efeitos mágicos de alta intensidade.',
    influences: ['Intensidade de feitiços', 'Superar resistências', 'Potência de encantamentos', 'Magia de grande escala'],
    notes: 'Poder não é reserva: um bruxo pode produzir efeitos intensos e se esgotar rápido.',
    developedBy: ['spell-practice', 'channeling', 'duel-practice'],
  },
  magicalReserve: {
    summary: 'Quantidade de energia mágica disponível (define a energia máxima).',
    influences: ['Quantidade de feitiços', 'Duração de atividades mágicas', 'Sustentação de encantamentos'],
    notes: 'Reserva elevada não torna cada feitiço mais poderoso.',
    developedBy: ['channeling', 'meditation'],
  },
  magicalControl: {
    summary: 'Precisão, estabilidade e eficiência ao manipular magia.',
    influences: ['Precisão', 'Desperdício de energia', 'Risco de falha', 'Feitiços complexos e delicados'],
    notes: 'Controle alto compensa parte da diferença de poder bruto e reduz o desperdício, nunca o custo inteiro.',
    developedBy: ['spell-practice', 'precision-drills', 'concentration'],
  },
  intelligence: {
    summary: 'Raciocínio, compreensão, análise e resolução de problemas.',
    influences: ['Compreensão teórica', 'Velocidade de estudo', 'Pesquisa', 'Planejamento'],
    notes: 'Inteligência não concede conhecimento: é preciso estudar cada área.',
    developedBy: ['theory-reading', 'problem-solving', 'research', 'guided-study'],
  },
  wisdom: {
    summary: 'Julgamento, maturidade e aplicação prática do conhecimento.',
    influences: ['Avaliar consequências', 'Decisões', 'Identificar riscos', 'Orientar pessoas'],
    notes: 'Não cresce só com a idade: exige reflexão sobre experiências relevantes.',
    developedBy: ['reflection', 'meditation', 'guided-study'],
  },
  perception: {
    summary: 'Observar e interpretar estímulos do ambiente.',
    influences: ['Detalhes', 'Detecção de ameaças', 'Investigação', 'Voo', 'Precisão'],
    notes: 'Percepção não é onisciência.',
    developedBy: ['flight-practice', 'precision-drills', 'research'],
  },
  agility: {
    summary: 'Velocidade corporal, coordenação, equilíbrio e reação física.',
    influences: ['Esquiva', 'Movimentação', 'Equilíbrio', 'Voo', 'Posicionamento'],
    notes: 'Agilidade não substitui conhecimento de combate.',
    developedBy: ['physical-training', 'flight-practice', 'duel-practice'],
  },
  constitution: {
    summary: 'Resistência física e capacidade de suportar esforço.',
    influences: ['Saúde máxima', 'Resistência à fadiga física', 'Recuperação', 'Treinos longos'],
    notes: 'Constituição alta não concede invulnerabilidade (saúde cresce de forma sublinear).',
    developedBy: ['physical-training', 'flight-practice'],
  },
  willpower: {
    summary: 'Determinação, disciplina mental e persistência.',
    influences: ['Concentração', 'Resistência a interferências mentais', 'Manter efeitos complexos', 'Resistir ao medo'],
    notes: 'Vontade não concede imunidade absoluta a magia mental.',
    developedBy: ['concentration', 'meditation', 'duel-practice'],
  },
  charisma: {
    summary: 'Comunicação, influência e presença social.',
    influences: ['Liderança', 'Negociação', 'Persuasão', 'Ensino'],
    notes: 'Carisma nunca obriga um NPC a amar, obedecer ou confiar no protagonista.',
    developedBy: ['social-practice', 'teaching-practice'],
  },
  magicalAffinity: {
    summary: 'Facilidade geral de compreender e interagir com fenômenos mágicos.',
    influences: ['Aprendizado mágico em geral', 'Adaptação a técnicas'],
    notes: 'Diferente das afinidades específicas (ex.: Poções); os dois bônus nunca se somam em duplicidade.',
    developedBy: ['theory-reading', 'channeling', 'spell-practice'],
  },
  luck: {
    summary: 'Pequenas variações favoráveis em situações de incerteza legítima.',
    influences: ['Resultados marginais', 'Encontros e descobertas fortuitas'],
    notes:
      'Não é treinável como os demais. Nunca torna o impossível possível, não garante vitória nem cria recursos; o deslocamento de probabilidade é limitado.',
    developedBy: [],
  },
};

/** Escala conceitual de atributos treináveis (referência de game design, não estatística oficial). */
export const ATTRIBUTE_SCALE: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: 'Capacidade inicial mínima' },
  { value: 10, label: 'Desenvolvimento elementar' },
  { value: 25, label: 'Aprendiz em desenvolvimento' },
  { value: 50, label: 'Desenvolvimento intermediário' },
  { value: 100, label: 'Referência de adulto bruxo comum' },
  { value: 200, label: 'Capacidade elevada' },
  { value: 400, label: 'Capacidade extraordinária' },
  { value: 800, label: 'Capacidade excepcional' },
  { value: 1200, label: 'Capacidade lendária' },
  { value: 2000, label: 'Capacidade extremamente rara' },
  { value: 5000, label: 'Excepcional (campanhas que permitam)' },
];

export function scaleLabel(value: number): string {
  let label = ATTRIBUTE_SCALE[0]?.label ?? '';
  for (const s of ATTRIBUTE_SCALE) if (value >= s.value) label = s.label;
  return label;
}
