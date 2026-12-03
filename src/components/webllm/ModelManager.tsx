import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { f32Alternative, WEBLLM_CANDIDATES, WEBLLM_PROFILE_DESCRIPTION, WEBLLM_PROFILE_LABEL, type WebLlmCandidate, type WebLlmProfileId } from '@/data/ai/webllmModels';
import { assessModel, formatBytes, VERDICT_LABEL, type CompatReport } from '@/engine/ai/webllmAssess';
import { useWebLlmEngine } from '@/hooks/useWebLlmEngine';
import { deleteCachedModel, isModelCached, sumManifestBytes } from '@/services/webllm/cache';
import { detectCompatibility } from '@/services/webllm/compat';
import { detectViewerEnvironment, probeModelAccess, type AccessReport } from '@/services/webllm/diagnostics';
import { getEngineClient } from '@/services/webllm/engineClient';

const TONE = { likely: 'success', uncertain: 'warning', unlikely: 'danger' } as const;
const PROFILES: WebLlmProfileId[] = ['light', 'balanced', 'advanced'];

type Access = { state: 'checking' } | { state: 'done'; report: AccessReport; bytes: number | null };

export interface LoadInfo {
  modelId: string;
  loadMs: number;
  fromCache: boolean;
}

/**
 * Gerenciador de modelos. Antes de qualquer download, testa o acesso aos arquivos oficiais
 * (pedidos de poucos KB) e mostra a causa exata de qualquer bloqueio. Downloads só depois de
 * confirmação explícita; excluir um modelo remove apenas o cache do WebLLM, nunca salvamentos.
 */
export function ModelManager({ compat: given, onLoaded }: { compat?: CompatReport | null; onLoaded?: (info: LoadInfo) => void }) {
  const status = useWebLlmEngine();
  const [detected, setDetected] = useState<CompatReport | null>(null);
  const compat = given === undefined ? detected : given;
  useEffect(() => {
    if (given === undefined) void detectCompatibility().then(setDetected);
  }, [given]);
  const [cached, setCached] = useState<Record<string, boolean>>({});
  const [access, setAccess] = useState<Record<string, Access>>({});
  const [confirm, setConfirm] = useState<{ kind: 'download' | 'delete'; model: WebLlmCandidate } | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; modelId?: string } | null>(null);

  const refreshCache = async () => {
    const entries = await Promise.all(WEBLLM_CANDIDATES.map(async (c) => [c.id, await isModelCached(c.id)] as const));
    setCached(Object.fromEntries(entries));
  };
  useEffect(() => {
    void refreshCache();
  }, []);

  const checkAccess = async (id: string): Promise<AccessReport> => {
    setAccess((a) => ({ ...a, [id]: { state: 'checking' } }));
    const report = await probeModelAccess(id);
    setAccess((a) => ({ ...a, [id]: { state: 'done', report, bytes: sumManifestBytes(report.manifest) } }));
    return report;
  };

  /** "Baixar e carregar…": testa o acesso primeiro; só abre a confirmação se os arquivos estiverem alcançáveis. */
  const prepareDownload = async (m: WebLlmCandidate) => {
    setMsg(null);
    const r = await checkAccess(m.id);
    if (r.ok) setConfirm({ kind: 'download', model: m });
    else setMsg({ ok: false, text: r.cause ?? 'Não foi possível acessar os arquivos do modelo.', modelId: m.id });
  };

  const load = async (m: WebLlmCandidate) => {
    setMsg(null);
    const fromCache = cached[m.id] === true;
    const r = await getEngineClient().load(m.id);
    if (r.ok) {
      const mode = getEngineClient().getStatus();
      const where = mode.phase === 'ready' && mode.mode === 'main-thread' ? ' (na página: o navegador não iniciou o worker)' : '';
      setMsg({ ok: true, text: `${m.name} carregado em ${(r.loadMs / 1000).toFixed(1)} s${fromCache ? ' (do cache)' : ''}${where}.` });
      onLoaded?.({ modelId: m.id, loadMs: r.loadMs, fromCache });
    } else if (r.error !== 'Carga cancelada.') {
      // Falha de rede genérica do WebLLM: refaz o teste de acesso para dizer a causa exata.
      const net = !/WebGPU|shader-f16|armazenamento|placa de vídeo/i.test(r.error);
      const probe = net ? await checkAccess(m.id) : null;
      setMsg({ ok: false, text: probe && !probe.ok && probe.cause ? probe.cause : r.error, modelId: m.id });
    } else setMsg({ ok: true, text: 'Carga cancelada. Os arquivos já completos continuam no cache.' });
    await refreshCache();
  };

  const remove = async (m: WebLlmCandidate) => {
    if (status.phase !== 'idle' && 'modelId' in status && status.modelId === m.id) await getEngineClient().release();
    try {
      await deleteCachedModel(m.id);
      setMsg({ ok: true, text: `${m.name} removido do cache do navegador. Campanhas e salvamentos não foram tocados.` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Falha ao excluir.' });
    }
    await refreshCache();
  };

  const busy = status.phase === 'loading' || status.phase === 'generating';
  const sizeText = (id: string) => {
    const a = access[id];
    if (!a) return 'não consultado';
    if (a.state === 'checking') return 'testando acesso…';
    if (a.bytes !== null) return formatBytes(a.bytes);
    return a.report.ok ? 'tamanho não informado pelo manifesto' : 'acesso bloqueado (veja a causa abaixo)';
  };
  const failedModel = msg && !msg.ok && msg.modelId ? WEBLLM_CANDIDATES.find((c) => c.id === msg.modelId) ?? null : null;
  const noF16 = compat !== null && compat.adapterFound && !compat.shaderF16;

  const row = (m: WebLlmCandidate) => {
    const a = access[m.id];
    const bytes = a?.state === 'done' ? a.bytes : null;
    const verdict = compat ? assessModel(compat, { id: m.id, vramMB: m.vramMB, lowResource: m.lowResource, needsShaderF16: m.needsShaderF16, downloadBytes: bytes }) : null;
    const isLoaded = (status.phase === 'ready' || status.phase === 'generating') && status.modelId === m.id;
    const alt = noF16 && m.quantization === 'q4f16_1' ? f32Alternative(m.id) : null;
    return (
      <li key={m.id} className="rounded-md border border-line p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-ink">{m.name}</span>
          <code className="text-xs text-ink-muted">{m.id}</code>
          {verdict && <Badge tone={TONE[verdict.verdict]}>Compatibilidade: {VERDICT_LABEL[verdict.verdict]}</Badge>}
          {cached[m.id] && <Badge tone="success">No cache</Badge>}
          {isLoaded && <Badge tone="accent">Carregado</Badge>}
        </div>
        <p className="mt-1 text-sm text-ink-secondary">
          Memória de vídeo pedida: ≈{formatBytes(m.vramMB * 1024 * 1024)} · Download: {sizeText(m.id)} · Contexto: {m.contextWindow} tokens · Licença: {m.license}
        </p>
        <p className="text-sm text-ink-muted">{m.notes}</p>
        {alt && (
          <p className="text-sm text-warning">
            Este adaptador não oferece shader-f16; a variante q4f32_1 ({alt.name}) tende a funcionar. Nada é baixado automaticamente.
          </p>
        )}
        {verdict && verdict.verdict !== 'likely' && (
          <details className="mt-1 text-sm text-ink-secondary">
            <summary className="cursor-pointer text-ink">Por que {VERDICT_LABEL[verdict.verdict].toLowerCase()}?</summary>
            <ul className="list-disc pl-5">
              {verdict.reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </details>
        )}
        {a?.state === 'done' && (
          <details className="mt-1 text-sm text-ink-secondary" open={!a.report.ok}>
            <summary className="cursor-pointer text-ink">Teste de acesso aos arquivos oficiais: {a.report.ok ? 'tudo acessível' : 'falhou'}</summary>
            <ul className="list-disc pl-5">
              {a.report.checks.map((c) => (
                <li key={c.url} className="break-words">
                  {c.kind === 'ok' ? '✓' : '✗'} {c.label}: {c.detail} <span className="text-ink-muted">({c.url})</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => void checkAccess(m.id)} disabled={a?.state === 'checking'}>
            {a?.state === 'done' ? 'Testar acesso de novo' : 'Testar acesso e tamanho'}
          </Button>
          {cached[m.id] ? (
            <Button size="sm" variant="primary" disabled={busy || isLoaded} onClick={() => void load(m)}>
              Carregar do cache
            </Button>
          ) : (
            <Button size="sm" variant="primary" disabled={busy || a?.state === 'checking'} onClick={() => void prepareDownload(m)}>
              Baixar e carregar…
            </Button>
          )}
          {cached[m.id] && (
            <Button size="sm" variant="danger" disabled={busy} onClick={() => setConfirm({ kind: 'delete', model: m })}>
              Excluir do cache…
            </Button>
          )}
        </div>
      </li>
    );
  };

  const viewer = detectViewerEnvironment();

  return (
    <Card>
      <h2 className="mb-1 font-display text-sm uppercase tracking-[0.18em] text-accent">Modelos</h2>
      <p className="mb-3 text-sm text-ink-secondary">
        Os pesos vêm do Hugging Face e a biblioteca WebGPU do GitHub, pelas APIs oficiais do WebLLM, e ficam no cache do navegador (separados das campanhas).
        Nada é baixado sem você confirmar. Um modelo por vez fica na memória.
      </p>

      {viewer.restricted && (
        <div role="note" aria-label="Download indisponível neste ambiente" className="mb-3 rounded-md border border-line-control p-3">
          <p className="text-sm font-semibold text-warning">Download de modelos só na versão independente</p>
          <p className="mt-1 text-sm text-ink-secondary">{viewer.reason}</p>
        </div>
      )}

      <EngineStatusBar />

      {msg && (
        <div role={msg.ok ? 'status' : 'alert'} className="mb-3 flex flex-col gap-2">
          <p className={msg.ok ? 'text-sm text-success' : 'text-sm text-danger'}>{msg.text}</p>
          {failedModel && (
            <div>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void (cached[failedModel.id] ? load(failedModel) : prepareDownload(failedModel))}>
                Tentar novamente
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col gap-5">
        {PROFILES.map((p) => (
          <section key={p} aria-labelledby={`perfil-${p}`}>
            <h3 id={`perfil-${p}`} className="font-display text-base text-heading">
              Perfil {WEBLLM_PROFILE_LABEL[p]}
            </h3>
            <p className="mb-2 text-sm text-ink-muted">{WEBLLM_PROFILE_DESCRIPTION[p]}</p>
            <ul className="flex flex-col gap-2">{WEBLLM_CANDIDATES.filter((c) => c.profile === p && c.quantization === 'q4f16_1').map(row)}</ul>
          </section>
        ))}
        <section aria-labelledby="perfil-f32">
          <h3 id="perfil-f32" className="font-display text-base text-heading">
            Alternativas sem shader-f16 (q4f32_1)
          </h3>
          <p className="mb-2 text-sm text-ink-muted">
            Para placas ou navegadores sem shader-f16. Usam mais memória de vídeo. {noF16 ? 'Recomendadas para este aparelho.' : 'Só são necessárias se as versões q4f16_1 falharem.'}
          </p>
          <ul className="flex flex-col gap-2">{WEBLLM_CANDIDATES.filter((c) => c.quantization === 'q4f32_1').map(row)}</ul>
        </section>
      </div>

      <ConfirmDialog
        open={confirm?.kind === 'download'}
        title={`Baixar ${confirm?.model.name ?? ''}?`}
        description={
          confirm && (
            <span>
              Os arquivos oficiais estão acessíveis. O navegador vai baixar {sizeText(confirm.model.id)} de huggingface.co e a biblioteca WebGPU de
              raw.githubusercontent.com, e ocupar cerca de {formatBytes(confirm.model.vramMB * 1024 * 1024)} de memória de vídeo. Use de preferência uma rede
              sem franquia. Você pode cancelar a qualquer momento; os arquivos já completos ficam no cache.
            </span>
          )
        }
        confirmLabel="Baixar e carregar"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const m = confirm?.model;
          setConfirm(null);
          if (m) void load(m);
        }}
      />
      <ConfirmDialog
        open={confirm?.kind === 'delete'}
        tone="danger"
        title={`Excluir ${confirm?.model.name ?? ''} do cache?`}
        description="Remove só os arquivos deste modelo do cache do navegador. Campanhas, memórias, salvamentos e configurações não são afetados. Para usar de novo será preciso baixar outra vez."
        confirmLabel="Excluir modelo"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const m = confirm?.model;
          setConfirm(null);
          if (m) void remove(m);
        }}
      />
    </Card>
  );
}

function EngineStatusBar() {
  const status = useWebLlmEngine();
  const client = getEngineClient();
  if (status.phase === 'idle')
    return (
      <div className="mb-3 text-sm text-ink-secondary" role="status">
        Nenhum modelo na memória.{status.lastError && <span className="block text-danger">Último erro: {status.lastError}</span>}
      </div>
    );
  if (status.phase === 'loading')
    return (
      <div className="mb-3 flex flex-col gap-2">
        <ProgressBar value={status.progress * 100} max={100} label={`Carregando ${status.modelId}`} valueText={`${Math.round(status.progress * 100)} %`} />
        <p className="break-words text-xs text-ink-muted">{status.text}</p>
        <div>
          <Button size="sm" variant="secondary" onClick={() => client.cancelLoad()}>
            Cancelar carga
          </Button>
        </div>
      </div>
    );
  return <ReadyBar modelId={status.modelId} generating={status.phase === 'generating'} />;
}

/** Modelo pronto: liberar memória e um teste rápido de geração em português. */
function ReadyBar({ modelId, generating }: { modelId: string; generating: boolean }) {
  const client = getEngineClient();
  const [test, setTest] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async () => {
    setTest({ ok: true, text: '…' });
    const r = await client.generate(
      [
        { role: 'system', content: 'Responda sempre em português do Brasil.' },
        { role: 'user', content: 'Em duas frases, descreva a chegada de um aluno novo ao castelo de uma escola de magia.' },
      ],
      { maxTokens: 120, temperature: 0.7, onDelta: (t) => setTest({ ok: true, text: t }) },
    );
    if (!r.ok) setTest({ ok: false, text: r.error });
    else {
      const m = r.result.metrics;
      const speed = m.decodeTokensPerSec === null ? 'velocidade não informada' : `${m.decodeTokensPerSec.toFixed(1)} tokens/s`;
      setTest({ ok: true, text: `${r.result.text}\n\n(${(m.wallMs / 1000).toFixed(1)} s · ${speed})` });
    }
  };
  return (
    <div className="mb-3 flex flex-col gap-2 text-sm" role="status">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink">
          {generating ? 'Gerando com' : 'Na memória:'} <code>{modelId}</code>
        </span>
        <Button size="sm" variant="secondary" disabled={generating} onClick={() => void run()}>
          Testar geração em português
        </Button>
        <Button size="sm" variant="secondary" disabled={generating} onClick={() => void client.release()}>
          Liberar memória
        </Button>
      </div>
      {test && <p className={test.ok ? 'whitespace-pre-wrap break-words text-ink-secondary' : 'text-danger'}>{test.text}</p>}
    </div>
  );
}
