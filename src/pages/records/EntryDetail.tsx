import { useEffect, useState } from 'react';
import { ArrowLeft, Pin, PinOff } from 'lucide-react';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { ENTRY_KIND_LABEL, IMPORTANCE_LABEL, entryRow, entryStatus, realDateLabel, worldMinuteLabel } from '@/engine/memory/presentation';
import { useAsync } from '@/hooks/useAsync';
import * as actions from '@/services/persistence/actions';
import { useUiStore } from '@/stores/uiStore';
import type { RecordsContext } from './useRecords';
import { NoteEditor } from './NoteEditor';
import { PromiseResolver } from './PromiseResolver';

const REL_LABEL: Record<string, string> = {
  cause: 'Causa',
  origin: 'Origem',
  result: 'Resultado',
  mentions: 'Menciona',
  'part-of': 'Parte de',
  supersedes: 'Substitui',
  about: 'Sobre',
  resolves: 'Resolve',
};

/**
 * Detalhe de um registro com navegação contextual (§108): referências e "citado por" abrem o
 * registro relacionado neste mesmo painel (identificadores estáveis, sem páginas duplicadas).
 */
export function EntryDetail({ ctx, id, onClose, onChanged }: { ctx: RecordsContext; id: string | null; onClose: () => void; onChanged: () => void }) {
  const [stack, setStack] = useState<string[]>([]);
  useEffect(() => setStack(id ? [id] : []), [id]);
  const current = stack[stack.length - 1] ?? null;
  const notify = useUiStore((s) => s.notify);
  const [n, setN] = useState(0);
  const data = useAsync(() => (current ? actions.entryDetail(ctx.campaignId, current, ctx.viewer) : Promise.resolve(null)), [current, ctx.campaignId, ctx.version, n]);
  const go = (to: string) => setStack((s) => [...s, to]);
  const refresh = () => {
    setN((x) => x + 1);
    onChanged();
  };

  async function togglePin(pinned: boolean) {
    if (!current) return;
    const r = await actions.memoryCommand(ctx.campaignId, { type: 'set-pinned', operationId: `pin:${current}:${Date.now()}`, id: current, pinned });
    if (!r.ok) notify({ title: 'Não foi possível', message: r.message, tone: 'danger' });
    refresh();
  }

  const d = data.status === 'ready' ? data.data : null;
  const e = d?.entry.entry;
  return (
    <Modal open={!!id} onClose={onClose} title={d ? d.entry.title : 'Registro'} size="lg">
      {stack.length > 1 && (
        <Button size="sm" variant="ghost" className="mb-2" leftIcon={<ArrowLeft aria-hidden className="size-4" />} onClick={() => setStack((s) => s.slice(0, -1))}>
          Voltar ao registro anterior
        </Button>
      )}
      {data.status === 'loading' && <LoadingState label="Abrindo registro…" />}
      {data.status === 'error' && <ErrorState message={data.message} />}
      {data.status === 'ready' && !d && <p className="text-sm text-ink-secondary">Este registro não existe ou não é conhecido pelo protagonista.</p>}
      {d && e && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
            <Badge tone="neutral">{ENTRY_KIND_LABEL[e.kind]}</Badge>
            <span>{worldMinuteLabel(e.at, true)}</span>
            <Badge tone="accent">{IMPORTANCE_LABEL[e.importance]}</Badge>
            {d.entry.access === 'full' && entryStatus(e) && <Badge tone="neutral">{entryStatus(e)}</Badge>}
            {d.entry.access === 'partial' && <Badge tone="neutral">Conhecido em parte</Badge>}
            {e.location && <span>· {e.location}</span>}
          </div>
          {d.entry.access === 'full' ? (
            <>
              {d.entry.text && e.data.kind !== 'journal' && <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{d.entry.text}</p>}
              {e.data.kind === 'promise' && (
                <dl className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
                  <div><dt className="inline text-ink-muted">Prometido: </dt><dd className="inline text-ink">{e.data.content}</dd></div>
                  <div><dt className="inline text-ink-muted">Prazo: </dt><dd className="inline text-ink">{e.data.deadline === null ? 'sem prazo' : worldMinuteLabel(e.data.deadline)}</dd></div>
                  {e.data.conditions && <div><dt className="inline text-ink-muted">Condições: </dt><dd className="inline text-ink">{e.data.conditions}</dd></div>}
                  {e.data.resolution && <div><dt className="inline text-ink-muted">Resolução: </dt><dd className="inline text-ink">{worldMinuteLabel(e.data.resolution.at)} — {e.data.resolution.note || '—'}{e.data.resolution.correction ? ' (correção)' : ''}</dd></div>}
                </dl>
              )}
              {e.data.kind === 'journal' && <p className="whitespace-pre-wrap break-words rounded-ww border border-line bg-bg p-3 text-sm leading-relaxed text-ink">{e.data.body}</p>}
              {e.data.kind === 'chapter' && (
                d.body ? <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">{d.body.text}</p> : <p className="text-sm text-ink-secondary">O texto integral deste capítulo não está disponível.</p>
              )}
              {e.data.kind === 'summary' && (
                <ul className="list-disc pl-5 text-sm text-ink">
                  {e.data.highlights.map((h) => <li key={h.id}><button type="button" className="text-left underline decoration-dotted hover:text-accent-strong" onClick={() => go(h.id)}>{h.text}</button></li>)}
                  {e.data.aggregates.map((a) => <li key={a.label}>{a.label}: {a.count}×</li>)}
                </ul>
              )}
              {e.tags.length > 0 && <p className="text-xs text-ink-muted">Etiquetas: {e.tags.join(', ')}</p>}
            </>
          ) : (
            <p className="text-sm text-ink-secondary">O protagonista só conhece o título deste registro.</p>
          )}

          {d.refs.length > 0 && (
            <section aria-label="Registros relacionados">
              <h3 className="mb-1 text-sm font-medium text-heading">Relacionados</h3>
              <ul className="flex flex-col gap-1">
                {d.refs.map(({ ref, entry }) => (
                  <li key={`${ref.rel}-${ref.id}`} className="text-sm">
                    <span className="text-ink-muted">{REL_LABEL[ref.rel] ?? ref.rel}: </span>
                    {entry ? (
                      <button type="button" className="text-left text-ink underline decoration-dotted hover:text-accent-strong" onClick={() => go(ref.id)}>{entryRow(entry).title}</button>
                    ) : (
                      <span className="text-ink-secondary">registro indisponível</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {d.backlinks.length > 0 && (
            <section aria-label="Citado por">
              <h3 className="mb-1 text-sm font-medium text-heading">Citado por</h3>
              <ul className="flex flex-col gap-1">
                {d.backlinks.map((b) => (
                  <li key={b.entry.id}>
                    <button type="button" className="text-left text-sm text-ink underline decoration-dotted hover:text-accent-strong" onClick={() => go(b.entry.id)}>
                      {b.title} <span className="text-ink-muted">({ENTRY_KIND_LABEL[b.entry.kind]})</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {d.changes.length > 0 && (
            <details className="rounded-ww border border-line p-2 text-sm">
              <summary className="cursor-pointer text-ink">Histórico de alterações ({d.changes.length})</summary>
              <ul className="mt-2 flex flex-col gap-1">
                {d.changes.map((c) => (
                  <li key={c.id} className="break-words text-ink-secondary">
                    {realDateLabel(c.realAt)} · {c.field}: “{c.before}” → “{c.after}” {c.reason && `(${c.reason})`}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {!ctx.readOnly && d.entry.access === 'full' && (
            <div className="flex flex-col gap-3 border-t border-line pt-3">
              <Button size="sm" variant="ghost" className="w-fit" leftIcon={e.pinned ? <PinOff aria-hidden className="size-4" /> : <Pin aria-hidden className="size-4" />} onClick={() => void togglePin(!e.pinned)}>
                {e.pinned ? 'Desafixar' : 'Fixar'}
              </Button>
              {e.data.kind === 'promise' && e.data.state === 'active' && <PromiseResolver ctx={ctx} promiseId={e.id} onDone={refresh} />}
              {e.data.kind === 'journal' && (e.data.entryKind === 'player-note' || e.data.entryKind === 'character-note') && (
                <NoteEditor ctx={ctx} edit={{ id: e.id, title: e.title, body: e.data.body, tags: e.tags }} onDone={refresh} />
              )}
            </div>
          )}
          {ctx.readOnly && <p className="text-xs text-warning">{ctx.readOnly}</p>}
        </div>
      )}
    </Modal>
  );
}
