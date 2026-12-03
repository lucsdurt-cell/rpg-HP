export const APP_NAME = 'Wizarding World RPG';
export const APP_SUBTITLE = 'Simulador de vida bruxa';
export const APP_VERSION = '0.7.1-alpha.1';
export const CURRENT_STAGE = 6;
export const TOTAL_STAGES = 20;
export const CURRENT_STAGE_TITLE = 'Mestre narrativo, capítulos e liberdade de ação';

export const stageLabel = (stage: number = CURRENT_STAGE): string =>
  `Etapa ${String(stage).padStart(2, '0')}/${TOTAL_STAGES}`;
