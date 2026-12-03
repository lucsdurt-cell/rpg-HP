import type { CreationStepId } from '@/types/creationEnums';

/**
 * Classificação da revisão:
 * - error: impede iniciar a campanha;
 * - warning: permitido, mas merece atenção;
 * - unusual: escolha incomum permitida pelas regras;
 * - future: funcionalidade registrada que só terá efeito em etapa futura.
 */
export type IssueSeverity = 'error' | 'warning' | 'unusual' | 'future';

export interface CreationIssue {
  code: string;
  severity: IssueSeverity;
  step: CreationStepId;
  message: string;
}

export const issue = (severity: IssueSeverity, step: CreationStepId, code: string, message: string): CreationIssue => ({
  severity, step, code, message,
});
