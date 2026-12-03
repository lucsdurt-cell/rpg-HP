import { useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Select';
import { BATTERY, type BatteryCaseId } from '@/data/ai/webllmBattery';
import { stats } from '@/engine/ai/batteryScoring';
import { useWebLlmEngine } from '@/hooks/useWebLlmEngine';
import { runCase, type BatteryReport, type CaseResult } from '@/services/webllm/battery';
import { getEngineClient } from '@/services/webllm/engineClient';

const SCORE_OPTIONS = [
  { value: '', label: 'Sem nota' },
  { value: '1', label: '1 — inutilizável' },
  { value: '2', label: '2 — fraco' },
  { value: '3', label: '3 — aceitável' },
  { value: '4', label: '4 — bom' },
  { value: '5', label: '5 — excelente' },
];

const fmt = (v: number | null, unit: string, digits = 1) => (v === null ? 'não informado' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: digits })} ${unit}`);

/** Bateria de avaliação: roda no modelo carregado, mede e permite exportar o relatório. */
export function BatteryPanel({ report, onReport }: { report: BatteryReport | null; onReport: (r: BatteryReport) => void }) {
  const status = useWebLlmEngine();
  const [running, setRunning] = useState<BatteryCaseId | 'all' | null>(null);
  const [live, setLive] = useState('');
  const ready = status.phase === 'ready' && report !== null && report.modelId === status.modelId;

  const upsert = (r: BatteryReport, res: CaseResult): BatteryReport => ({ ...r, results: [...r.results.filter((x) => x.caseId !== res.caseId), res] });

  const run = async (ids: BatteryCaseId[]) => {
    if (!report) return;
    let current = report;
    setRunning(ids.length > 1 ? 'all' : (ids[0] ?? null));
    for (const id of ids) {
      const c = BATTERY.find((b) => b.id === id);
      if (!c) continue;
      setLive('');
      const res = await runCase(getEngineClient(), c, setLive);
      current = upsert(current, res);
      onReport(current);
      if (getEngineClient().getStatus().phase !== 'ready') break;
    }
    setRunning(null);
  };

  const rate = (caseId: BatteryCaseId, value: string) => {
    if (!report) return;
    onReport({ ...report, results: report.results.map((r) => (r.caseId === caseId ? { ...r, humanScore: value ? Number(value) : null } : r)) });
  };

  const exportJson = () => {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webllm-${report.modelId}-${report.createdAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <h2 className="mb-1 font-display text-sm uppercase tracking-[0.18em] text-accent">Bateria de avaliação</h2>
      <p className="mb-3 text-sm text-ink-secondary">
        Sete testes: narrativa em português, ação livre, JSON, regras, diálogo, memória de contexto e sessão longa. As verificações automáticas são heurísticas; a
        nota de qualidade é sua. Tempos e velocidades vêm do próprio WebLLM e do relógio do navegador. Nada aqui é salvo em campanhas.
      </p>
      {!ready && <p className="mb-3 text-sm text-warning">Carregue um modelo acima para rodar a bateria.</p>}
      <div className="mb-3 flex flex-wrap gap-2">
        <Button size="sm" variant="primary" disabled={!ready || running !== null} loading={running === 'all'} loadingLabel="Rodando…" onClick={() => void run(BATTERY.map((b) => b.id))}>
          Rodar todos
        </Button>
        <Button size="sm" variant="secondary" disabled={status.phase !== 'generating'} onClick={() => void getEngineClient().interrupt()}>
          Interromper geração
        </Button>
        <Button size="sm" variant="ghost" disabled={!report || report.results.length === 0} onClick={exportJson}>
          Exportar relatório (JSON)
        </Button>
      </div>
      {running && (
        <div className="mb-3 rounded-md border border-line p-3">
          <p className="mb-1 text-xs text-ink-muted">Saída em tempo real</p>
          <p className="whitespace-pre-wrap break-words text-sm text-ink" aria-live="off">
            {live || '…'}
          </p>
        </div>
      )}
      <ul className="flex flex-col gap-3">
        {BATTERY.map((c) => {
          const res = report?.results.find((r) => r.caseId === c.id) ?? null;
          const passed = res ? res.checks.filter((k) => k.passed).length : 0;
          const decode = stats(res?.turns.map((t) => t.metrics?.decodeTokensPerSec ?? null) ?? []);
          const firstTok = stats(res?.turns.map((t) => t.metrics?.firstTokenMs ?? null) ?? []);
          return (
            <li key={c.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-ink">{c.label}</span>
                {res && (
                  <Badge tone={passed === res.checks.length ? 'success' : 'warning'}>
                    {passed}/{res.checks.length} verificações
                  </Badge>
                )}
                <Button size="sm" variant="ghost" disabled={!ready || running !== null} loading={running === c.id} loadingLabel="Rodando…" onClick={() => void run([c.id])}>
                  Rodar
                </Button>
              </div>
              <p className="text-sm text-ink-muted">{c.goal}</p>
              {res && (
                <div className="mt-2 flex flex-col gap-2">
                  <p className="text-sm text-ink-secondary">
                    Decodificação: {fmt(decode.mean, 'tok/s')} · Primeiro trecho: {fmt(firstTok.mean, 'ms', 0)} · Tempo total:{' '}
                    {fmt(res.turns.reduce((s, t) => s + (t.metrics?.wallMs ?? 0), 0) / 1000, 's')}
                  </p>
                  <ul className="text-sm">
                    {res.checks.map((k) => (
                      <li key={k.label} className={k.passed ? 'text-success' : 'text-danger'}>
                        {k.passed ? '✓ Passou' : '✗ Falhou'}: {k.label}
                        {k.detail && <span className="text-ink-secondary"> — {k.detail}</span>}
                      </li>
                    ))}
                  </ul>
                  <details className="text-sm">
                    <summary className="cursor-pointer text-ink">Ver resposta{res.turns.length > 1 ? `s (${res.turns.length} turnos)` : ''}</summary>
                    {res.turns.map((t, i) => (
                      <p key={i} className="mt-1 whitespace-pre-wrap break-words text-ink-secondary">
                        {t.error ? `Erro: ${t.error}` : t.text}
                      </p>
                    ))}
                  </details>
                  <Select label="Sua nota de qualidade" value={res.humanScore === null ? '' : String(res.humanScore)} options={SCORE_OPTIONS} onChange={(v) => rate(c.id, v)} className="max-w-xs" />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
