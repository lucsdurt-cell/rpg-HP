import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { buttonClasses } from '@/components/ui/buttonStyles';
import { WEBLLM_CONSUMPTION_LABEL } from '@/data/rules/webllmRules';
import { useWebLlmEngine } from '@/hooks/useWebLlmEngine';
import { loadProviderConfig, saveProviderConfig } from '@/services/narrative/providerConfig';
import type { ProviderConfig, WebLlmSettings } from '@/services/validation/aiSchemas';
import { useCampaignStore } from '@/stores/campaignStore';

// O gerenciador só é carregado quando o usuário abre a seção (mantém as configurações leves).
const ModelManager = lazy(() => import('@/components/webllm/ModelManager').then((m) => ({ default: m.ModelManager })));

const DETAIL_LABEL: Record<WebLlmSettings['detail'], string> = { concise: 'Conciso', balanced: 'Equilibrado', immersive: 'Imersivo' };

/**
 * Provedor do narrador (etapa 6, §97–§99, §112; WebLLM preferido na etapa 7.1). Padrão: narrador local, sem rede. A opção de IA
 * externa usa um proxy próprio (ver server/README.md); a chave NUNCA é digitada aqui.
 */
export function AiProviderSection() {
  const [cfg, setCfg] = useState<ProviderConfig>(() => loadProviderConfig());
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const usage = useCampaignStore((s) => s.campaign?.state.narrative?.usage ?? null);
  const engine = useWebLlmEngine();
  const [managerOpen, setManagerOpen] = useState(false);
  const w = cfg.webllm;
  const setW = (patch: Partial<WebLlmSettings>) => setCfg({ ...cfg, webllm: { ...w, ...patch } });

  const save = () => {
    const r = saveProviderConfig(cfg);
    const okText =
      cfg.kind === 'local'
        ? 'Narrador local ativo.'
        : cfg.kind === 'webllm'
          ? 'WebLLM preferido. Enquanto nenhum modelo estiver carregado, o narrador local é usado.'
          : 'Proxy configurado. Se ele falhar, o jogo continua com o narrador local.';
    setMsg(r.ok ? { ok: true, text: okText } : { ok: false, text: r.error });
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
            { value: 'webllm', label: 'WebLLM no navegador (preferido, gratuito)' },
            { value: 'local', label: 'Narrador local (sem IA)' },
            { value: 'proxy', label: 'IA externa via proxy próprio' },
          ]}
        />
        {cfg.kind === 'webllm' && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-ink-secondary">
              O modelo roda no seu computador (WebGPU), sem chaves e sem custos. Nada é baixado nem carregado automaticamente: escolha e carregue um modelo no
              gerenciador. Sem modelo carregado, o narrador local continua funcionando.
            </p>
            <p className="text-sm text-ink" role="status">
              Modelo na memória:{' '}
              {engine.phase === 'ready' || engine.phase === 'generating' ? <code>{engine.modelId}</code> : engine.phase === 'loading' ? `carregando (${Math.round(engine.progress * 100)} %)` : 'nenhum'}
            </p>
            <Select label="Nível de detalhe" value={w.detail} onChange={(v) => setW({ detail: v })} options={(Object.keys(DETAIL_LABEL) as Array<WebLlmSettings['detail']>).map((v) => ({ value: v, label: DETAIL_LABEL[v] }))} />
            <Select
              label="Consumo"
              value={w.consumption}
              onChange={(v) => setW({ consumption: v })}
              description="Define quanto contexto e quantas palavras o modelo usa por turno."
              options={(Object.keys(WEBLLM_CONSUMPTION_LABEL) as Array<WebLlmSettings['consumption']>).map((v) => ({ value: v, label: WEBLLM_CONSUMPTION_LABEL[v] }))}
            />
            <Checkbox label="Usar contexto dos NPCs presentes" checked={w.useNpcContext} onChange={(v) => setW({ useNpcContext: v })} />
            <Checkbox label="Usar memórias da campanha" description="Envia ao modelo local as memórias relevantes (promessas, decisões, pessoas presentes), respeitando segredos. Nada sai do navegador." checked={w.useMemory} onChange={(v) => setW({ useMemory: v })} />
            <Checkbox label="Usar o universo canônico" description="Preferência guardada; depende da biblioteca canônica da etapa 7 (pausada)." checked={w.useCanon} onChange={(v) => setW({ useCanon: v })} />
            <p className="text-xs text-ink-secondary">Download automático de modelos e chamadas pagas automáticas estão sempre desligados.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setManagerOpen((o) => !o)} aria-expanded={managerOpen}>
                {managerOpen ? 'Fechar gerenciador de modelos' : 'Gerenciar modelos'}
              </Button>
              <Link to="/laboratorio/webllm" className={buttonClasses('ghost', 'sm')}>
                Testar modelos no protótipo
              </Link>
            </div>
            {managerOpen && (
              <Suspense fallback={<p className="text-sm text-ink-secondary">Carregando o gerenciador…</p>}>
                <ModelManager />
              </Suspense>
            )}
          </div>
        )}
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
