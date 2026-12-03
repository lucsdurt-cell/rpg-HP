import { Pencil } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { SheetSection } from '@/engine/creation/sheet';

/** Ficha de personagem em seções; com `editBase`, cada seção ganha um link "Editar". */
export function CharacterSheetView({ sections, editBase }: { sections: readonly SheetSection[]; editBase?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {sections.map((s) => (
        <section key={s.id} aria-labelledby={`sheet-${s.id}`} className="min-w-0 rounded-ww border border-line bg-bg-secondary/40 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 id={`sheet-${s.id}`} className="font-display text-sm uppercase tracking-[0.18em] text-accent">{s.title}</h3>
            {editBase && (
              <Link to={`${editBase}/${s.step}`} className="inline-flex items-center gap-1 text-xs text-ink-muted underline-offset-2 hover:text-accent-strong hover:underline">
                <Pencil aria-hidden className="size-3.5" /> Editar<span className="ww-sr-only"> {s.title}</span>
              </Link>
            )}
          </div>
          <dl className="flex flex-col gap-1.5 text-sm">
            {s.rows.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-3">
                <dt className="text-ink-muted">{k}</dt>
                <dd className="min-w-0 break-words text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}
