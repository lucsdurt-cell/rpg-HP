import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { assessPlatform, formatBytes, VERDICT_LABEL, type CompatReport } from '@/engine/ai/webllmAssess';

const yesNo = (v: boolean | null) => (v === null ? 'não informado' : v ? 'sim' : 'não');
const TONE = { likely: 'success', uncertain: 'warning', unlikely: 'danger' } as const;

export function CompatPanel({ report, checking, onCheck, onPersist, persistMsg }: { report: CompatReport | null; checking: boolean; onCheck: () => void; onPersist: () => void; persistMsg: string | null }) {
  const verdict = report ? assessPlatform(report) : null;
  const rows: Array<[string, string]> = report
    ? [
        ['Contexto seguro (HTTPS/localhost)', yesNo(report.secureContext)],
        ['API WebGPU', yesNo(report.hasWebGpuApi)],
        ['Adaptador encontrado', yesNo(report.adapterFound)],
        ['Fabricante / arquitetura', [report.vendor, report.architecture].filter(Boolean).join(' · ') || 'não informado'],
        ['Descrição do adaptador', report.description ?? 'não informada'],
        ['Adaptador de software', yesNo(report.isFallbackAdapter)],
        ['shader-f16', yesNo(report.shaderF16)],
        ['Maior buffer', formatBytes(report.maxBufferSize)],
        ['Maior buffer de armazenamento', formatBytes(report.maxStorageBufferBindingSize)],
        ['Memória do aparelho (navigator.deviceMemory)', report.deviceMemoryGB === null ? 'não informada' : `≈${report.deviceMemoryGB} GB (o navegador arredonda e limita)`],
        ['Cota de armazenamento do site', report.storageQuotaBytes === null ? 'não informada' : `${formatBytes(report.storageUsageBytes)} usados de ${formatBytes(report.storageQuotaBytes)}`],
        ['Armazenamento persistente', yesNo(report.storagePersisted)],
      ]
    : [];
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-display text-sm uppercase tracking-[0.18em] text-accent">Compatibilidade</h2>
        {verdict && <Badge tone={TONE[verdict.verdict]}>{VERDICT_LABEL[verdict.verdict]}</Badge>}
        <Button size="sm" variant="ghost" onClick={onCheck} loading={checking} loadingLabel="Verificando…">
          Verificar de novo
        </Button>
      </div>
      <p className="mb-3 text-sm text-ink-secondary">
        A verificação só consulta o navegador: não baixa nada e não ocupa a placa de vídeo. A memória de vídeo real não é exposta pelos navegadores, então a
        compatibilidade só é confirmada carregando um modelo.
      </p>
      {verdict && (
        <ul className="mb-3 list-disc pl-5 text-sm text-ink">
          {verdict.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {report && (
        <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="break-words text-ink">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" onClick={onPersist}>
          Pedir armazenamento persistente
        </Button>
        {persistMsg && <span className="text-sm text-ink-secondary" role="status">{persistMsg}</span>}
      </div>
    </Card>
  );
}
