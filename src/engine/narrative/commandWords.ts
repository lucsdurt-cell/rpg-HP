/**
 * Palavras de comando do jogador reconhecidas fora do interpretador (etapa 7.2 §37). Puro e leve:
 * pode ser importado pela interface sem carregar o motor narrativo.
 */
import { normalizeText } from '@/engine/memory/normalize';

/** "Próximo", "Prox", "Continue", "Continua", "Prossiga", "Próximo capítulo"… */
export function isContinueCommand(text: string): boolean {
  const n = normalizeText(text).replace(/[.!…]+$/g, '').trim();
  return /^(proximo|prox|continue|continua|continuar|prossiga|prosseguir|seguir|segue|proximo capitulo|proxima cena|e depois)$/.test(n);
}
