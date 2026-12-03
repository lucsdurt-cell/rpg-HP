/**
 * Ações mágicas GENÉRICAS de teste (o grimório real chega na etapa 11). Servem para validar
 * custo energético, eficiência por controle e falha mesmo com energia suficiente.
 */
export interface GenericMagicAction {
  id: string;
  name: string;
  /** Custo base em PM para intensidade 1, 1 alvo, duração 1. */
  baseCost: number;
  /** Complexidade 1–5: multiplica o custo e exige controle. */
  complexity: number;
  /** Controle recomendado para execução estável. */
  controlRequirement: number;
  /** Poder mínimo para o efeito existir (abaixo: impossível, sorte não ajuda). */
  minPower: number;
  sustained: boolean;
}

export const GENERIC_ACTIONS: readonly GenericMagicAction[] = [
  { id: 'test-light', name: 'Efeito luminoso simples (teste)', baseCost: 1, complexity: 1, controlRequirement: 3, minPower: 1, sustained: false },
  { id: 'test-shield', name: 'Barreira genérica (teste)', baseCost: 6, complexity: 3, controlRequirement: 60, minPower: 20, sustained: false },
  { id: 'test-force', name: 'Impulso de força (teste)', baseCost: 10, complexity: 2, controlRequirement: 40, minPower: 50, sustained: false },
  { id: 'test-ward', name: 'Proteção sustentada (teste)', baseCost: 15, complexity: 4, controlRequirement: 150, minPower: 80, sustained: true },
];

export const findGenericAction = (id: string) => GENERIC_ACTIONS.find((a) => a.id === id);
