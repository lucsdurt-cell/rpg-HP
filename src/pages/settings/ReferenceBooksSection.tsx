import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Select } from '@/components/ui/Select';
import { BOOKS } from '@/engine/reference/books';
import type * as ReferenceActions from '@/services/reference/actions';
import type { ReferenceBookRow } from '@/services/reference/referenceDb';

type Actions = typeof ReferenceActions;
const load = (): Promise<Actions> => import('@/services/reference/actions');

/** Lê o arquivo como texto (UTF-8), com FileReader quando `File.text` não existe. */
function readText(f: File): Promise<string> {
  if (typeof f.text === 'function') return f.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error);
    r.readAsText(f, 'utf-8');
  });
}

/**
 * Livros de referência (etapa 7G): o jogador importa os próprios arquivos .txt dos sete livros. O texto
 * fica só neste navegador (IndexedDB próprio, fora dos salvamentos e das exportações). O narrador com
 * modelo local consulta trechos curtos, só de livros cujo ano letivo já começou na campanha.
 */
export function ReferenceBooksSection() {
  const [books, setBooks] = useState<ReferenceBookRow[] | null>(null);
  const [forced, setForced] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<{ ok: boolean; text: string }[]>([]);
  const [confirmAll, setConfirmAll] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      setBooks(await (await load()).listReferenceBooks());
    } catch {
      setBooks([]);
      setMsgs([{ ok: false, text: 'Este navegador não permitiu abrir o armazenamento local dos livros.' }]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    const out: { ok: boolean; text: string }[] = [];
    const a = await load();
    for (const f of Array.from(files)) {
      try {
        const r = await a.importBookText(f.name, await readText(f), forced ? Number(forced) : null);
        out.push(r.ok ? { ok: true, text: `${r.book.title}: importado (${r.book.chunks} trechos).` } : { ok: false, text: r.message });
      } catch {
        out.push({ ok: false, text: `Falha ao ler ou guardar "${f.name}".` });
      }
    }
    setMsgs(out);
    setBusy(false);
    if (input.current) input.current.value = '';
    await refresh();
  };

  return (
    <Card>
      <h2 className="mb-1 font-display text-sm uppercase tracking-[0.18em] text-accent">Livros de referência</h2>
      <div className="flex flex-col gap-4">
        <p className="text-sm text-ink-secondary">
          Importe os arquivos de texto (.txt) dos sete livros para o narrador com modelo local consultar trechos da história. Os textos ficam só neste navegador: não vão para o site, para o repositório nem para as exportações de campanha.
        </p>
        <p className="text-sm text-ink-secondary">Sem spoilers: numa campanha, só entram livros cujo ano letivo já começou. Com a fidelidade ao cânone em "sandbox", nenhum.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label="Livro" value={forced} onChange={setForced} options={[{ value: '', label: 'Detectar pelo arquivo' }, ...BOOKS.map((b) => ({ value: String(b.no), label: `${b.no}. ${b.title}` }))]} description="Escolha um livro só se a detecção falhar (um arquivo por vez)." />
          <div className="flex flex-col gap-1">
            <label htmlFor="ww-ref-files" className="text-sm font-medium text-ink">
              Arquivos .txt
            </label>
            <input
              ref={input}
              id="ww-ref-files"
              type="file"
              accept=".txt,text/plain"
              multiple={!forced}
              disabled={busy}
              onChange={(e) => void onFiles(e.target.files)}
              className="rounded-ww border border-line-control bg-surface px-3 py-2 text-sm text-ink file:mr-3 file:rounded-ww file:border-0 file:bg-accent-fill file:px-3 file:py-1 file:text-on-accent"
            />
          </div>
        </div>
        <div aria-live="polite" role="status" className="flex flex-col gap-1">
          {busy && <p className="text-sm text-ink-secondary">Importando…</p>}
          {msgs.map((m) => (
            <p key={m.text} className={m.ok ? 'text-sm text-success' : 'text-sm text-danger'}>
              {m.ok ? '✓ ' : '✗ '}
              {m.text}
            </p>
          ))}
        </div>
        {books && books.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {books.map((b) => (
              <li key={b.no} className="flex flex-wrap items-center justify-between gap-2 rounded-ww border border-line bg-surface px-3 py-2">
                <span className="text-sm text-ink">
                  {b.no}. {b.title}
                  <span className="block text-xs text-ink-secondary">
                    {b.chunks} trechos · {Math.round(b.chars / 1000)} mil caracteres · {b.fileName}
                  </span>
                </span>
                <Button size="sm" variant="ghost" onClick={() => void load().then((a) => a.deleteReferenceBook(b.no)).then(refresh)}>
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          books && <p className="text-sm text-ink-secondary">Nenhum livro importado.</p>
        )}
        {books && books.length > 0 && (
          <Button variant="secondary" onClick={() => setConfirmAll(true)}>
            Remover todos os livros
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirmAll}
        title="Remover todos os livros?"
        description="Apaga só os textos importados deste navegador. Campanhas e salvamentos não são afetados."
        confirmLabel="Remover"
        tone="danger"
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          void load().then((a) => a.deleteAllReferenceBooks()).then(refresh);
        }}
      />
    </Card>
  );
}
