import { useCallback, useState } from 'react';
import type { NotificationTone } from '@/types/domain';
import { useCampaignStore } from '@/stores/campaignStore';
import { useUiStore } from '@/stores/uiStore';

let counter = 0;

/**
 * Identificador de operação único (idempotência dos comandos temporais). Combina a sequência do
 * estado temporal (cresce a cada comando aceito, sobrevive a recarregamentos) com um contador da
 * sessão; respeita o formato `timeId` (letras, números, -, :, ., _; até 96 caracteres).
 */
export function nextOperationId(prefix: string, timeSeq: number): string {
  counter += 1;
  return `${prefix}-${timeSeq + 1}-${counter}`.slice(0, 96);
}

export interface ActionMessage {
  title: string;
  message?: string;
  tone?: NotificationTone;
}

/**
 * Dispara comandos temporais pela porta única (`dispatchTime` → `executeTimeCommand`) e informa o
 * resultado na região de avisos (aria-live). Erros do motor aparecem com a mensagem do próprio motor.
 */
export function useTimeActions() {
  const dispatchTime = useCampaignStore((s) => s.dispatchTime);
  const notify = useUiStore((s) => s.notify);
  const [pending, setPending] = useState<string | null>(null);

  const run = useCallback(
    async (key: string, build: (operationId: string) => Record<string, unknown>, success: string | ((result: unknown) => ActionMessage)): Promise<boolean> => {
      const seq = useCampaignStore.getState().campaign?.state.time.seq ?? 0;
      setPending(key);
      try {
        const res = await dispatchTime(build(nextOperationId('ui', seq)));
        if (!res.ok) {
          notify({ title: 'Ação não realizada', message: res.message, tone: 'danger', autoDismissMs: 10_000 });
          return false;
        }
        const msg = typeof success === 'string' ? { title: success } : success(res.result);
        notify({ title: msg.title, message: msg.message, tone: msg.tone ?? 'success' });
        return true;
      } finally {
        setPending(null);
      }
    },
    [dispatchTime, notify],
  );

  /**
   * Comandos do motor de progressão (etapa 3) pela porta `dispatch` → `executeCommand` — usado
   * para criar e editar métodos de treino (§32). Mesma região de avisos e mesmo estado `pending`.
   */
  const dispatch = useCampaignStore((s) => s.dispatch);
  const runMechanics = useCallback(
    async (key: string, build: (operationId: string) => Record<string, unknown>, success: string): Promise<boolean> => {
      const seq = useCampaignStore.getState().campaign?.state.mechanics.seq ?? 0;
      setPending(key);
      try {
        const res = await dispatch(build(nextOperationId('mec', seq)));
        if (!res.ok) {
          notify({ title: 'Ação não realizada', message: res.message, tone: 'danger', autoDismissMs: 10_000 });
          return false;
        }
        notify({ title: success, tone: 'success' });
        return true;
      } finally {
        setPending(null);
      }
    },
    [dispatch, notify],
  );

  return { run, runMechanics, pending, notify };
}
