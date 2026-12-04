/** Roadmap permanente do projeto (espelhado em docs/ROADMAP.md). */
export type StageStatus = 'done' | 'in_progress' | 'planned';

export interface RoadmapStage {
  stage: number;
  title: string;
  status: StageStatus;
}

export const ROADMAP: readonly RoadmapStage[] = [
  { stage: 1, title: 'Arquitetura, interface e identidade visual', status: 'done' },
  { stage: 2, title: 'Criação de personagem e personalização da campanha', status: 'done' },
  { stage: 3, title: 'Atributos, ranks e progressão gradual', status: 'done' },
  { stage: 4, title: 'Calendário, passagem do tempo e rotinas permanentes', status: 'done' },
  { stage: 5, title: 'Salvamento, memória persistente e histórico', status: 'done' },
  { stage: 6, title: 'Mestre de RPG, capítulos e escolhas personalizadas', status: 'done' },
  { stage: 7, title: 'Lore, personagens canônicos e personalidades', status: 'in_progress' },
  { stage: 8, title: 'Linha do tempo, efeito borboleta e consequências', status: 'in_progress' },
  { stage: 9, title: 'Autonomia dos NPCs, amizades e relacionamentos', status: 'in_progress' },
  { stage: 10, title: 'Hogwarts, disciplinas, professores e vida escolar', status: 'in_progress' },
  { stage: 11, title: 'Especializações, treinamento e grimório', status: 'planned' },
  { stage: 12, title: 'Combate, duelos, equipamentos e varinhas', status: 'planned' },
  { stage: 13, title: 'Patrono, animagia, metamorfomagia e magia mental', status: 'planned' },
  { stage: 14, title: 'Quadribol, vassouras e competições', status: 'planned' },
  { stage: 15, title: 'Criação de feitiços, pesquisas, alquimia e invenções', status: 'planned' },
  { stage: 16, title: 'Economia, Gringotes, comércio e empresas', status: 'planned' },
  { stage: 17, title: 'Exploração, profissões, instituições e reputação', status: 'planned' },
  { stage: 18, title: 'Casamento, filhos, genealogia e heranças', status: 'planned' },
  { stage: 19, title: 'Envelhecimento, longevidade, morte e saltos temporais', status: 'planned' },
  { stage: 20, title: 'Integração completa, inteligência artificial, balanceamento e testes', status: 'planned' },
];

export const stageTitle = (stage: number): string =>
  ROADMAP.find((s) => s.stage === stage)?.title ?? 'Etapa desconhecida';
