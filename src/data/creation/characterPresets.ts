/** Predefinições de personagem: pontos de partida editáveis (aplicados por engine/creation/defaults). */
import type { CampaignModeId } from './campaignModes';

export interface CharacterPreset {
  id: string;
  label: string;
  description: string;
  modeId: CampaignModeId;
  attributesMethod: 'absolute' | 'balanced' | 'point-buy' | 'random' | 'custom';
  potentialTier: 'limited' | 'common' | 'elevated' | 'exceptional' | 'unlimited';
  ancestry?: 'muggle-born' | 'half-blood' | 'pure-blood' | 'unknown';
  archetypeId?: string;
  socioeconomic?: 'poor' | 'humble' | 'middle' | 'comfortable' | 'rich' | 'aristocratic';
  knowledgeLevel?: 'none' | 'basic-society' | 'family';
  talents?: string[];
  /** Ambições: o padrão é deixar a história revelar. */
  motivations?: string[];
}

export const CHARACTER_PRESETS: readonly CharacterPreset[] = [
  { id: 'recommended', label: 'Configuração recomendada', description: 'Modo canônico, época de Harry Potter, 11 anos em julho de 1991, perto da carta.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'common' },
  { id: 'common-wizard', label: 'Bruxo comum', description: 'Perfil ordinário, sem talentos especiais.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'common', talents: [] },
  { id: 'dedicated-apprentice', label: 'Aprendiz dedicado', description: 'Disciplinado e persistente; progride pelo esforço.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'elevated', archetypeId: 'scholar', talents: ['exceptional-memory'] },
  { id: 'prodigy', label: 'Prodígio', description: 'Potencial excepcional e afinidade alta, mas nenhuma maestria inicial.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'exceptional', archetypeId: 'researcher', talents: ['exceptional-reserve'] },
  { id: 'explorer', label: 'Explorador', description: 'Curioso, corajoso e atraído por criaturas e lugares distantes.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'common', archetypeId: 'explorer', talents: ['creature-empathy'] },
  { id: 'inventor', label: 'Inventor', description: 'Criativo, com instinto para runas e soluções novas.',
    modeId: 'canonical', attributesMethod: 'balanced', potentialTier: 'elevated', archetypeId: 'inventor', talents: ['rune-sense'] },
  { id: 'zero-to-unlimited', label: 'Do zero ao ilimitado', description: '11 anos, os 12 atributos em 1 (total 12), potencial ilimitado sem crescimento exponencial, nenhuma maestria. Tudo será conquistado.',
    modeId: 'alternate', attributesMethod: 'absolute', potentialTier: 'unlimited', talents: [], motivations: ['story-reveals'] },
];
export const findPreset = (id: string) => CHARACTER_PRESETS.find((p) => p.id === id);
