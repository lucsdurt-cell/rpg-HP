import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { INITIAL_ALTERATIONS } from '@/data/history/interventions';
import { campaignHistoryStarted } from '@/engine/history/commands';
import type { HistoryConfig, HistoryState } from '@/services/validation/historySchemas';
import { useCampaignStore } from '@/stores/campaignStore';

const MODES = [
  { value: 'strict', label: 'Cânone rígido — o mundo segue os livros; sem intervenções' },
  { value: 'dynamic', label: 'Dinâmico — os livros como tendência, com variação natural' },
  { value: 'alternate', label: 'História alternativa — permite alterações iniciais' },
  { value: 'sandbox', label: 'Sandbox — o cânone posterior ao início não é agendado' },
  { value: 'custom', label: 'Personalizado' },
] as const;
const PRIOR = [
  { value: 'none', label: 'Nenhum — o protagonista não sabe o que o jogador sabe' },
  { value: 'suspicions', label: 'Pressentimentos — só boatos vagos' },
  { value: 'authorized', label: 'Autorizado — suspeitas, nunca provas' },
] as const;

let seq = 0;
const opId = (kind: string) => `hist-ui:${kind}:${Date.now().toString(36)}:${(seq += 1)}`;

/** Aba "Configuração" (§52–§54): modo, conhecimento prévio, comparação e alterações iniciais. */
export function HistorySettingsSection({ history }: { history: HistoryState }) {
  const dispatch = useCampaignStore((s) => s.dispatchHistory);
  const readOnly = useCampaignStore((s) => !!s.readOnlyReason);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [alts, setAlts] = useState<string[]>(history.initialAlterations);
  const started = campaignHistoryStarted(history);
  const cfg = history.config;

  async function run(cmd: Record<string, unknown>) {
    setBusy(true);
    const r = await dispatch({ at: history.evaluatedUntil, ...cmd });
    setBusy(false);
    setMessage(r.message);
  }
  const patch = (p: Partial<HistoryConfig>) => run({ type: 'set-config', operationId: opId('cfg'), patch: p });
  const locked = started || readOnly || busy;

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="hist-mode" className="flex flex-col gap-3">
        <h2 id="hist-mode" className="font-display text-heading">Modo da história</h2>
        <Select label="Modo" value={cfg.mode} options={MODES} onChange={(mode) => void patch({ mode })} disabled={locked}
          description={started ? 'A campanha já viveu acontecimentos: o modo ficou fixo para não reescrever o passado.' : 'Só pode mudar antes do primeiro acontecimento vivido.'} />
        <Select label="Conhecimento prévio do protagonista" value={cfg.priorKnowledge} options={PRIOR} onChange={(priorKnowledge) => void patch({ priorKnowledge })} disabled={locked} />
      </section>
      <section aria-labelledby="hist-options" className="flex flex-col gap-4">
        <h2 id="hist-options" className="font-display text-heading">Opções</h2>
        <Switch label="Comparar com os livros" checked={cfg.compareWithCanon} onChange={(compareWithCanon) => void patch({ compareWithCanon })} disabled={readOnly || busy}
          description="Mostra o que os livros contam, inclusive o futuro (spoilers). Só exibe; nunca muda a campanha." />
        <Switch label="Variação natural" checked={cfg.naturalVariance} onChange={(naturalVariance) => void patch({ naturalVariance })} disabled={readOnly || busy}
          description="Acontecimentos incertos (como o placar de uma final) podem terminar de outro jeito, sempre pelo sorteio da campanha." />
        <Switch label="Acontecimentos originais" checked={cfg.originalEvents} onChange={(originalEvents) => void patch({ originalEvents })} disabled={readOnly || busy}
          description="Antagonistas podem tentar de novo por outros caminhos quando o plano original falha." />
      </section>
      <section aria-labelledby="hist-alts" className="flex flex-col gap-3">
        <h2 id="hist-alts" className="font-display text-heading">Alterações iniciais</h2>
        <p className="text-sm text-ink-secondary">
          {cfg.mode === 'strict' ? 'O modo cânone rígido não aceita alterações iniciais.' : started ? 'A campanha já começou: alterações iniciais não podem mais ser escolhidas.' : 'Mudanças no passado anterior ao início, validadas pelo motor contra a data de início.'}
        </p>
        {INITIAL_ALTERATIONS.map((a) => (
          <Checkbox key={a.id} label={a.label} description={a.description} checked={alts.includes(a.id)} disabled={locked || cfg.mode === 'strict'}
            onChange={(on) => setAlts((cur) => (on ? [...cur, a.id] : cur.filter((x) => x !== a.id)))} />
        ))}
        <div>
          <Button variant="primary" size="sm" disabled={locked || cfg.mode === 'strict'} onClick={() => void run({ type: 'initial-alterations', operationId: opId('alt'), ids: alts })}>
            Aplicar alterações iniciais
          </Button>
        </div>
      </section>
      {message && (
        <p role="status" className="text-sm text-ink">
          {message}
        </p>
      )}
    </div>
  );
}
