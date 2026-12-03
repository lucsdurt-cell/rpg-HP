/** Rótulos das preferências narrativas (etapa 6, §148). Somente texto. */
import type { NarrativePrefs } from '@/services/validation/narrativeSchemas';

type Opts<K extends keyof NarrativePrefs> = { value: NarrativePrefs[K] & string; label: string }[];

export const PREF_OPTIONS: {
  length: Opts<'length'>;
  style: Opts<'style'>;
  dialogues: Opts<'dialogues'>;
  perspective: Opts<'perspective'>;
  pace: Opts<'pace'>;
  choiceMode: Opts<'choiceMode'>;
  humor: Opts<'humor'>;
  variety: Opts<'variety'>;
  ordering: Opts<'ordering'>;
  riskDisplay: Opts<'riskDisplay'>;
} = {
  length: [
    { value: 'very-brief', label: 'Muito breve' }, { value: 'brief', label: 'Breve' }, { value: 'moderate', label: 'Moderada' },
    { value: 'detailed', label: 'Detalhada' }, { value: 'extensive', label: 'Extensa' }, { value: 'adaptive', label: 'Adaptável' },
  ],
  style: [
    { value: 'balanced', label: 'Equilibrado' }, { value: 'cinematic', label: 'Cinematográfico' }, { value: 'literary', label: 'Literário' },
    { value: 'objective', label: 'Objetivo' }, { value: 'immersive', label: 'Imersivo' }, { value: 'detailed', label: 'Detalhado' },
    { value: 'descriptive', label: 'Descritivo' }, { value: 'dynamic', label: 'Dinâmico' }, { value: 'custom', label: 'Personalizado' },
  ],
  dialogues: [
    { value: 'few', label: 'Poucos' }, { value: 'balanced', label: 'Equilibrados' }, { value: 'many', label: 'Muitos' },
    { value: 'predominant', label: 'Predominantes' }, { value: 'adaptive', label: 'Adaptável' },
  ],
  perspective: [{ value: 'second', label: 'Segunda pessoa (você)' }, { value: 'third', label: 'Terceira pessoa' }, { value: 'first', label: 'Primeira pessoa' }],
  pace: [
    { value: 'contemplative', label: 'Contemplativo' }, { value: 'slow', label: 'Lento' }, { value: 'balanced', label: 'Equilibrado' },
    { value: 'fast', label: 'Rápido' }, { value: 'adaptive', label: 'Adaptável' },
  ],
  choiceMode: [{ value: 'compact', label: 'Compacto (6)' }, { value: 'balanced', label: 'Equilibrado (8)' }, { value: 'wide', label: 'Amplo (12)' }, { value: 'custom', label: 'Personalizado' }],
  humor: [
    { value: 'rare', label: 'Raro' }, { value: 'occasional', label: 'Ocasional' }, { value: 'balanced', label: 'Equilibrado' },
    { value: 'frequent', label: 'Frequente' }, { value: 'adaptive', label: 'Adaptável' },
  ],
  variety: [
    { value: 'conventional', label: 'Convencional' }, { value: 'balanced', label: 'Equilibrada' }, { value: 'creative', label: 'Criativa' },
    { value: 'very-wide', label: 'Muito ampla' }, { value: 'custom', label: 'Personalizada' },
  ],
  ordering: [{ value: 'natural', label: 'Natural' }, { value: 'by-approach', label: 'Por abordagem' }, { value: 'varied', label: 'Variada' }],
  riskDisplay: [{ value: 'immersive', label: 'Imersivo (sem rótulos)' }, { value: 'general', label: 'Geral' }, { value: 'detailed', label: 'Detalhado' }],
};
