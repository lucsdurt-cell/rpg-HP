/** Validação pura da ação personalizada. Resolução real: etapa 6. */
export const CUSTOM_ACTION_MAX_LENGTH = 1000;
export const CUSTOM_ACTION_MIN_LENGTH = 3;

export type CustomActionValidation = { ok: true; text: string } | { ok: false; error: string };

export function validateCustomAction(raw: string): CustomActionValidation {
  const text = raw.trim();
  if (text.length === 0) return { ok: false, error: 'Descreva a ação antes de enviar.' };
  if (text.length < CUSTOM_ACTION_MIN_LENGTH)
    return { ok: false, error: `A ação precisa ter pelo menos ${CUSTOM_ACTION_MIN_LENGTH} caracteres.` };
  if (text.length > CUSTOM_ACTION_MAX_LENGTH)
    return { ok: false, error: `A ação ultrapassa o limite de ${CUSTOM_ACTION_MAX_LENGTH} caracteres.` };
  return { ok: true, text };
}
