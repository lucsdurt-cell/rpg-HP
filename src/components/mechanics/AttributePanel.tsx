import { useState } from 'react';
import type { AttributeRow } from '@/engine/mechanics/presentation';
import { fmt } from '@/engine/mechanics/presentation';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { cn } from '@/utils/cn';

/** Lista de atributos + detalhe do selecionado. Sem barra de máximo 100 para atributos sem teto. */
export function AttributePanel({ rows }: { rows: readonly AttributeRow[] }) {
  const [selectedId, setSelectedId] = useState(rows[0]?.id ?? 'magicalPower');
  const selected = rows.find((r) => r.id === selectedId) ?? rows[0];
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <ul aria-label="Atributos" className="flex flex-col gap-1">
        {rows.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              aria-pressed={r.id === selected?.id}
              onClick={() => setSelectedId(r.id)}
              className={cn(
                'grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-ww border px-3 py-2 text-left text-sm',
                r.id === selected?.id ? 'border-accent bg-accent/10' : 'border-line hover:border-ink-muted',
              )}
            >
              <span className="min-w-0 truncate text-ink">{r.label}</span>
              <span className="tabular-nums text-ink">
                {fmt(r.effective)}
                {r.effective !== r.base && <span className="ml-1 text-xs text-ink-muted">(base {fmt(r.base)})</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {selected && <AttributeDetail row={selected} />}
    </div>
  );
}

function AttributeDetail({ row }: { row: AttributeRow }) {
  return (
    <section aria-labelledby="attr-detail" className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
      <h3 id="attr-detail" className="font-display text-base text-accent-strong">{row.label}</h3>
      <p className="mt-1 text-sm text-ink">{row.summary}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
        <Item k="Valor inicial" v={fmt(row.initial)} />
        <Item k="Valor base" v={fmt(row.base)} />
        <Item k="Valor efetivo" v={fmt(row.effective)} />
        <Item k="Modificadores permanentes" v={row.permanentModifier ? fmt(row.permanentModifier, 1) : 'Nenhum'} />
        <Item k="Modificadores temporários" v={row.temporaryModifier ? fmt(row.temporaryModifier, 1) : 'Nenhum'} />
        <Item k="Fadiga" v={row.fatiguePenalty ? `−${fmt(row.fatiguePenalty * 100, 0)}% no efetivo` : 'Sem penalidade'} />
        <Item k="Limite" v={row.ceilingText} />
        <Item k="Referência" v={row.scale} />
        <Item k="Aguardando consolidação" v={row.pendingEffort > 0 ? `${fmt(row.pendingEffort, 2)} de esforço` : 'Nada pendente'} />
      </dl>
      <div className="mt-3">
        {/* Progresso só para o próximo ponto: existe referência definida (0 a 1). */}
        <ProgressBar value={row.fraction * 100} max={100} label="Progresso para o próximo ponto" valueText={row.fractionText} tone="arcane" />
      </div>
      {row.atCeiling && <p className="mt-2 text-sm text-danger">Limite natural atingido: treino comum não ultrapassa este valor.</p>}
      <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Influencia</h4>
      <p className="text-sm text-ink">{row.influences.join(' · ')}</p>
      <p className="mt-2 text-sm text-ink-muted">{row.notes}</p>
      <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Atividades relacionadas</h4>
      <p className="text-sm text-ink">{row.activities.length ? row.activities.join(' · ') : 'Não treinável por atividades (regras especiais).'}</p>
      <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Modificadores ativos</h4>
      {row.modifiers.length === 0 ? (
        <p className="text-sm text-ink-muted">Nenhum.</p>
      ) : (
        <ul className="text-sm">
          {row.modifiers.map((m) => (
            <li key={m.id}>{m.label} — {m.kind}, {m.effect} ({m.duration})</li>
          ))}
        </ul>
      )}
      <h4 className="mt-4 text-xs uppercase tracking-wider text-ink-muted">Histórico recente</h4>
      <p className="text-sm tabular-nums text-ink">{row.recent.map((r) => `${r.label}: ${fmt(r.value)}`).join(' → ')}</p>
    </section>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-muted">{k}</dt>
      <dd className="break-words text-ink">{v}</dd>
    </div>
  );
}
