/**
 * Manipuladores do modo demonstração. Apenas confirmam localmente que os
 * componentes funcionam. Não geram consequências narrativas nem gravam dados.
 */
export const DEMO_RESOLUTION_NOTICE = 'A resolução de ações será implementada na etapa 6.';

export function demoChoiceAcknowledgement(label: string, title: string): string {
  return `Componente funcionando: escolha ${label} — “${title}” recebida. Nenhuma consequência foi gerada. ${DEMO_RESOLUTION_NOTICE}`;
}

/** Simula a latência de envio para exercitar o estado de carregamento. */
export async function demoSubmitCustomAction(text: string, delayMs = 700): Promise<string> {
  await new Promise((resolve) => setTimeout(resolve, delayMs));
  return `Ação personalizada recebida (${text.length} caracteres). Nenhuma consequência foi gerada. ${DEMO_RESOLUTION_NOTICE}`;
}
