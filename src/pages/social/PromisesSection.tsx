import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PromptDialog } from '@/components/ui/PromptDialog';
import type { ProtagonistContext } from '@/engine/npc/simulate';
import { promisesView } from '@/engine/npc/view';
import type { SocialState } from '@/services/validation/socialSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

type Outcome = 'kept' | 'broken' | 'renegotiated' | 'unfeasible';
const OUTCOMES: Array<{ id: Outcome; label: string }> = [
  { id: 'kept', label: 'Cumpri' },
  { id: 'broken', label: 'Não cumpri' },
  { id: 'renegotiated', label: 'Renegociar' },
  { id: 'unfeasible', label: 'Ficou inviável' },
];
let seq = 0;

/** Promessas feitas e recebidas. Promessas não expiram sozinhas: só quem prometeu as resolve. */
export function PromisesSection({ social, self, now }: { social: SocialState; self: ProtagonistContext; now: number }) {
  const dispatch = useCampaignStore((s) => s.dispatchSocial);
  const readOnly = useCampaignStore((s) => !!s.readOnlyReason);
  const rows = useMemo(() => promisesView(social, self, now), [social, self, now]);
  const [pending, setPending] = useState<{ id: string; outcome: Outcome } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  if (!rows.length) return <p className="text-sm text-ink-secondary">Nenhuma promessa ainda. Você pode prometer algo a alguém na ficha da pessoa.</p>;
  return (
    <div className="flex flex-col gap-3">
      {message && <p role="status" className="rounded-ww border border-line bg-bg-secondary p-3 text-sm text-ink">{message}</p>}
      <ul className="flex flex-col gap-3">
        {rows.map((p) => (
          <li key={p.id} className="rounded-ww border border-line bg-bg-secondary p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-ink-secondary">{p.direction === 'made' ? `Você prometeu a ${p.withName}` : `${p.withName} prometeu a você`}</span>
              <Badge tone={p.stateId === 'pending' ? 'neutral' : 'mystic'}>{p.state}</Badge>
              {p.overdue && <Badge>Prazo passou</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink">{p.text}</p>
            <p className="mt-1 text-xs text-ink-muted">Feita em {p.madeAt}{p.due ? ` · prazo ${p.due}` : ' · sem prazo'}</p>
            {p.direction === 'made' && p.stateId === 'pending' && (
              <div className="mt-2 flex flex-wrap gap-2">
                {OUTCOMES.map((o) => (
                  <Button key={o.id} size="sm" variant="secondary" disabled={readOnly || busy} onClick={() => setPending({ id: p.id, outcome: o.id })}>{o.label}</Button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      <PromptDialog
        open={!!pending}
        title="Resolver promessa"
        description="Conte em poucas palavras o que aconteceu. A reação da pessoa é proporcional à importância da promessa."
        label="O que aconteceu?"
        maxLength={200}
        confirmLabel="Registrar"
        busy={busy}
        onCancel={() => setPending(null)}
        onConfirm={async (text) => {
          if (!pending) return;
          const cur = pending;
          setPending(null);
          setBusy(true);
          const r = await dispatch({ type: 'resolve-promise', operationId: `soc-ui:promise:${Date.now().toString(36)}:${(seq += 1)}`, at: now, promiseId: cur.id, outcome: cur.outcome, justification: text });
          setBusy(false);
          setMessage(r.message);
        }}
      />
    </div>
  );
}
