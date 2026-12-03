import { useSyncExternalStore } from 'react';

/** Assinatura reativa de uma media query. Retorna false sem suporte a matchMedia. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => undefined;
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false),
    () => false,
  );
}

/** Ponto de corte do layout completo de três colunas (Tailwind "lg"). */
export const DESKTOP_QUERY = '(min-width: 1024px)';
