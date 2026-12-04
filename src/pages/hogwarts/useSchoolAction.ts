import { useState } from 'react';
import { useCampaignStore } from '@/stores/campaignStore';

let seq = 0;

/** Envia um comando escolar pela loja (validação, idempotência e gravação ficam no motor/loja). */
export function useSchoolAction() {
  const dispatch = useCampaignStore((s) => s.dispatchSchool);
  const readOnly = useCampaignStore((s) => !!s.readOnlyReason);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function run(command: Record<string, unknown>): Promise<unknown> {
    setBusy(true);
    seq += 1;
    const r = await dispatch({ operationId: `sch-ui:${String(command.type)}:${Date.now().toString(36)}:${seq}`, ...command });
    setBusy(false);
    setMessage(r.message);
    return r.ok ? r.result : null;
  }
  return { run, busy, disabled: busy || readOnly, message, readOnly };
}
