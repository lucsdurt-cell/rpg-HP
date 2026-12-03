/** Acesso protegido ao localStorage (modo privado, bloqueios e cotas). */
export function safeLocalStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}
