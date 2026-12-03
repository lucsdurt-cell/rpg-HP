/** Identificador de operação para comandos do jogador (idempotência; o id do registro deriva dele). */
export const newOpId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
