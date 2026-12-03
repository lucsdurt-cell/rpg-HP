import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { loadProviderConfig, saveProviderConfig } from '@/services/narrative/providerConfig';
import type { ProviderConfig } from '@/services/validation/aiSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

/**
 * Provedor do narrador (etapa 6, §97–§99, §112). Padrão: narrador local, sem rede. A opção de IA
 * externa usa um proxy próprio (ver server/README.md); a chave NUNCA é digitada aqui.
 */
export function AiProviderSection() {
  const [cfg, setCfg] = useState<ProviderConfig>(() => loadProviderConfig());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const usage = useCampaignStore((s) => s.campaign?.state.narrative?.usage ?? null);

  const save = () => {
    const r = saveProviderConfig(cfg);
    setMsg(r.ok ? { ok: true, text: cfg.kind === 'local' ? 'Narrador local ativo.' : 'Proxy configurado. Se ele falhar, o jogo continua com o narrador local.' } : { ok: false, text: r.error });
  };

  return (
    <Card>
      <h2 className="mb-1 flex items-center gap-2 font-display text-sm uppercase tracking-[0.18em] text-accent">
        Narrador e inteligência artificial <Badge>Opcional</Badge>
      </h2>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-secondary">
          O narrador local funciona sem internet e sem custos. Uma IA externa só melhora o texto: os resultados continuam decididos pelo motor do jogo, e
          qualquer texto inconsistente é descartado.
        </p>
        <Select
          label="Provedor"
          value={cfg.kind}
          onChange={(v) => setCfg({ ...cfg, kind: v })}
          options={[
            { value: 'local', label: 'Narrador local (padrão)' },
            { value: 'proxy', label: 'IA externa via proxy próprio' },
          ]}
        />
        {cfg.kind === 'proxy' && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="ai-endpoint" className="text-sm font-medium text-ink">
                Endereço do proxy
              </label>
              <input
                id="ai-endpoint"
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                value={cfg.endpoint}
                onChange={(e) => setCfg({ ...cfg, endpoint: e.target.value })}
                placeholder="http://localhost:8787/narrate"
                aria-describedby="ai-endpoint-help"
                className="rounded-ww border border-line-control bg-bg-secondary px-3 py-2 text-ink placeholder:text-placeholder focus:border-accent"
              />
              <p id="ai-endpoint-help" className="text-xs text-ink-secondary">
                Nunca coloque chaves aqui. A chave fica só no servidor proxy (arquivo .env), fora do navegador.
              </p>
            </div>
            <Checkbox label="Entendo que o provedor externo pode cobrar por uso e receber o texto das cenas" checked={cfg.acknowledgedCosts} onChange={(v) => setCfg({ ...cfg, acknowledgedCosts: v })} />
            <Select
              label="Limite de chamadas por sessão"
              value={String(cfg.maxCallsPerSession)}
              onChange={(v) => setCfg({ ...cfg, maxCallsPerSession: Number(v) })}
              options={['20', '60', '150', '300'].map((v) => ({ value: v, label: `${v} chamadas` }))}
            />
          </>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={save}>
            Salvar provedor
          </Button>
          <div aria-live="polite" role="status">
            {msg && <p className={msg.ok ? 'text-sm text-ink-secondary' : 'text-sm text-danger'}>{msg.text}</p>}
          </div>
        </div>
        {usage && (
          <p className="text-xs text-ink-secondary">
            Uso nesta campanha: {usage.localTurns} turnos locais · {usage.calls} pedidos à IA ({usage.failures} sem uso) · tokens informados pelo provedor:{' '}
            {usage.inputTokens + usage.outputTokens}. Custos reais dependem do provedor; o jogo não estima preços.
          </p>
        )}
      </div>
    </Card>
  );
}
