import { z } from 'zod';

/**
 * Preferências visuais do usuário (não pertencem a nenhuma campanha).
 * Incrementar PREFERENCES_VERSION sempre que o formato mudar e adicionar
 * uma migração em services/storage/preferencesStorage.ts.
 */
export const PREFERENCES_VERSION = 2;

export const THEMES = ['arcane', 'gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'] as const;
export const NARRATIVE_SIZES = ['small', 'medium', 'large', 'xlarge'] as const;
export const UI_SCALES = ['90', '100', '110', '125'] as const;
export const MOTION_MODES = ['system', 'reduced', 'full'] as const;
export const CONTRASTS = ['normal', 'high'] as const;
export const DENSITIES = ['comfortable', 'compact'] as const;
export const LANGUAGES = ['pt-BR'] as const;

export const preferencesSchema = z.object({
  theme: z.enum(THEMES),
  narrativeSize: z.enum(NARRATIVE_SIZES),
  uiScale: z.enum(UI_SCALES),
  animations: z.boolean(),
  /** Modo econômico (v2): desliga cenário SVG, desfoques, texturas e animações. */
  economyMode: z.boolean(),
  motion: z.enum(MOTION_MODES),
  contrast: z.enum(CONTRASTS),
  density: z.enum(DENSITIES),
  leftPanelDefaultOpen: z.boolean(),
  rightPanelDefaultOpen: z.boolean(),
  language: z.enum(LANGUAGES),
});

export type Preferences = z.infer<typeof preferencesSchema>;
export type ThemeId = Preferences['theme'];

export const DEFAULT_PREFERENCES: Preferences = Object.freeze({
  theme: 'arcane',
  narrativeSize: 'medium',
  uiScale: '100',
  animations: true,
  economyMode: false,
  motion: 'system',
  contrast: 'normal',
  density: 'comfortable',
  leftPanelDefaultOpen: true,
  rightPanelDefaultOpen: true,
  language: 'pt-BR',
}) as Preferences;

export const preferencesEnvelopeSchema = z.object({
  version: z.number().int().positive(),
  savedAt: z.string(),
  data: z.unknown(),
});

export const THEME_LABEL: Record<ThemeId, string> = {
  arcane: 'Arcano (padrão)',
  gryffindor: 'Grifinória — vermelho e dourado',
  slytherin: 'Sonserina — verde e prata',
  ravenclaw: 'Corvinal — azul e bronze',
  hufflepuff: 'Lufa-Lufa — amarelo e preto',
};

export const NARRATIVE_SIZE_REM: Record<Preferences['narrativeSize'], string> = {
  small: '1rem',
  medium: '1.125rem',
  large: '1.25rem',
  xlarge: '1.4rem',
};
