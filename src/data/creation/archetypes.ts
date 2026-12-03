/** Arquétipos de personalidade: apenas sugestões iniciais de traços (0–100). */
import type { ARCHETYPE_IDS, TraitId } from '@/types/creationEnums';

export type ArchetypeId = (typeof ARCHETYPE_IDS)[number];
export interface ArchetypeDefinition {
  id: ArchetypeId;
  label: string;
  description: string;
  traits: Partial<Record<TraitId, number>>;
}

export const ARCHETYPES: readonly ArchetypeDefinition[] = [
  { id: 'scholar', label: 'Estudioso', description: 'Busca compreender tudo pelo estudo.', traits: { curiosity: 80, discipline: 75, patience: 65 } },
  { id: 'explorer', label: 'Explorador', description: 'Movido pelo desconhecido.', traits: { curiosity: 85, courage: 70, independence: 70 } },
  { id: 'inventor', label: 'Inventor', description: 'Cria soluções onde outros veem problemas.', traits: { creativity: 85, curiosity: 75, persistence: 65 } },
  { id: 'strategist', label: 'Estrategista', description: 'Planeja vários passos à frente.', traits: { prudence: 80, selfControl: 75, ambition: 65 } },
  { id: 'protector', label: 'Protetor', description: 'Coloca os outros antes de si.', traits: { loyalty: 85, courage: 75, empathy: 70 } },
  { id: 'competitor', label: 'Competidor', description: 'Quer ser o melhor.', traits: { competitiveness: 85, ambition: 75, persistence: 70 } },
  { id: 'leader', label: 'Líder', description: 'Os outros tendem a segui-lo.', traits: { sociability: 75, courage: 70, ambition: 70 } },
  { id: 'researcher', label: 'Pesquisador', description: 'Investiga com método e paciência.', traits: { patience: 80, discipline: 80, curiosity: 75 } },
  { id: 'dreamer', label: 'Sonhador', description: 'Imagina mundos melhores.', traits: { creativity: 80, empathy: 70, discipline: 35 } },
  { id: 'rebel', label: 'Rebelde', description: 'Questiona regras e autoridades.', traits: { independence: 85, courage: 70, humility: 35 } },
  { id: 'reserved', label: 'Reservado', description: 'Observa antes de agir.', traits: { sociability: 25, prudence: 70, selfControl: 70 } },
  { id: 'diplomat', label: 'Diplomata', description: 'Busca acordos e pontes.', traits: { empathy: 80, sociability: 75, patience: 70 } },
  { id: 'custom', label: 'Personalizado', description: 'Defina cada traço livremente.', traits: {} },
];
export const findArchetype = (id: string) => ARCHETYPES.find((a) => a.id === id);
