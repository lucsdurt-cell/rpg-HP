/**
 * Personagens de TESTE, totalmente fictícios (laboratório e testes automatizados).
 * Não representam personagens das obras. Perfis canônicos (etapa 7) seguirão o contrato
 * CanonProfileContract: valores são interpretações do RPG, nunca estatísticas oficiais,
 * variam por fase da vida e jamais são infinitos.
 */
import type { TestCharacterSpec } from '@/engine/mechanics/factory';

export interface CanonProfileContract {
  characterId: string;
  /** Fase da vida/época a que o perfil se refere (um personagem tem perfis diferentes por fase). */
  phase: { label: string; age: number; year: number };
  /** Interpretação do RPG — nunca estatística oficial. */
  interpretationNote: string;
  sources: string[];
  attributes: Record<string, number>;
  knowledge: Array<{ area: string; stage: string }>;
  experience: Array<{ category: string; points: number }>;
  /** Proibido: valores infinitos ou invencibilidade narrativa. */
  invulnerable: false;
}

export const TEST_FIXTURES: readonly TestCharacterSpec[] = [
  { id: 'fx-beginner', name: 'Iniciante de teste (fictício)' },
  {
    id: 'fx-acceptance', name: 'Cenário de aceitação (fictício)',
    talents: [{ definitionId: 'metamorphmagus' }, { definitionId: 'natural-legilimens' }],
  },
  {
    id: 'fx-common-adult', name: 'Adulto comum de teste (fictício)', potential: { tier: 'common', customCeiling: null },
    current: { magicalPower: 95, magicalReserve: 110, magicalControl: 90, intelligence: 120, wisdom: 105, perception: 100, agility: 85, constitution: 100, willpower: 95, charisma: 110, magicalAffinity: 90, luck: 20 },
  },
  {
    id: 'fx-power', name: 'Bruxo A — potência (fictício)',
    current: { magicalPower: 500, magicalReserve: 500, magicalControl: 100, intelligence: 150, wisdom: 120, perception: 150, agility: 120, constitution: 150, willpower: 150, charisma: 100, magicalAffinity: 150, luck: 20 },
  },
  {
    id: 'fx-control', name: 'Bruxo B — controle (fictício)',
    current: { magicalPower: 300, magicalReserve: 300, magicalControl: 600, intelligence: 150, wisdom: 120, perception: 150, agility: 120, constitution: 150, willpower: 150, charisma: 100, magicalAffinity: 150, luck: 20 },
  },
  {
    id: 'fx-near-limit', name: 'Próximo do limite (fictício)', potential: { tier: 'limited', customCeiling: null },
    current: { magicalPower: 230, magicalReserve: 230, magicalControl: 230, intelligence: 230, wisdom: 230, perception: 230, agility: 230, constitution: 230, willpower: 230, charisma: 230, magicalAffinity: 230, luck: 30 },
  },
  {
    id: 'fx-legendary', name: 'Lendário de teste (fictício)',
    current: { magicalPower: 1300, magicalReserve: 1200, magicalControl: 1400, intelligence: 1250, wisdom: 1100, perception: 1000, agility: 700, constitution: 800, willpower: 1200, charisma: 900, magicalAffinity: 1100, luck: 60 },
  },
];

export const findFixture = (id: string) => TEST_FIXTURES.find((f) => f.id === id);
