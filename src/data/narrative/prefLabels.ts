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
  mode: Opts<'mode'>;
  reports: Opts<'reports'>;
} = {
  length: [
    { value: 'brief', label: 'Breve (150–350 palavras)' }, { value: 'normal', label: 'Normal (400–800)' }, { value: 'immersive', label: 'Imersivo (800–1.500)' },
    { value: 'literary', label: 'Literário (1.500–2.500)' }, { value: 'epic', label: 'Épico (2.500–4.000)' }, { value: 'adaptive', label: 'Adaptável' },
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
  choiceMode: [{ value: 'compact', label: 'Compacto (6)' }, { value: 'balanced', label: 'Equilibrado (10)' }, { value: 'wide', label: 'Amplo (12)' }, { value: 'extended', label: 'Ampliado (15)' }, { value: 'custom', label: 'Personalizado (até 20)' }],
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
  mode: [{ value: 'chapters', label: 'Por capítulos (a história segue até a próxima decisão)' }, { value: 'turns', label: 'Uma ação por vez (etapa 6)' }],
  reports: [{ value: 'milestones', label: 'Em marcos (recolhido)' }, { value: 'every-turn', label: 'A cada ação (aberto)' }, { value: 'on-request', label: 'Só quando eu pedir' }],
};
