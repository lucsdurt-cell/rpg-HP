import { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Aba sincronizada com a rota (`?aba=`). Cada opção do painel lateral tem destino explícito
 * (§109): várias opções podem compartilhar a mesma página e abrir abas diferentes. A aba vem da
 * URL; sem parâmetro, vale o padrão da rota. Trocar de aba atualiza a URL sem empilhar histórico.
 */
export function useRouteTab<T extends string>(valid: readonly T[], fallback: T): [T, (id: string) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('aba');
  const tab = raw && (valid as readonly string[]).includes(raw) ? (raw as T) : fallback;
  const setTab = useCallback(
    (id: string) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id === fallback) next.delete('aba');
          else next.set('aba', id);
          return next;
        },
        { replace: true },
      );
    },
    [setParams, fallback],
  );
  return [tab, setTab];
}
