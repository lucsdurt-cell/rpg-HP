import { LayoutTemplate } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { TemplateView } from '@/engine/time/presentation/planningView';

export interface TemplatePickerProps {
  templates: readonly TemplateView[];
  onApply: (template: TemplateView) => void;
  busyKey: string | null;
}

/** Modelos de rotina prontos: aplicar cria rotinas comuns, que podem ser editadas depois. */
export function TemplatePicker({ templates, onApply, busyKey }: TemplatePickerProps) {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      {templates.map((t) => (
        <article key={t.id} className="flex flex-col rounded-ww border border-line bg-surface p-4" aria-label={`Modelo ${t.label}`}>
          <h3 className="flex items-center gap-2 font-display text-lg text-heading">
            <LayoutTemplate aria-hidden className="size-4 shrink-0 text-accent" />
            {t.label}
          </h3>
          <p className="mt-1 text-sm text-ink-muted">{t.description}</p>
          <ul className="mt-3 flex flex-1 flex-col gap-1.5 text-sm">
            {t.routines.map((r) => (
              <li key={r.name} className="text-ink">
                <span className="font-medium">{r.name}</span>
                <span className="block text-xs text-ink-muted">{r.schedule} · {r.timing}</span>
              </li>
            ))}
          </ul>
          <Button className="mt-3 self-start" size="sm" variant="secondary" onClick={() => onApply(t)} disabled={!!busyKey} loading={busyKey === `template-${t.id}`} loadingLabel="Aplicando…">
            Aplicar modelo ({t.routines.length} {t.routines.length === 1 ? 'rotina' : 'rotinas'})
          </Button>
        </article>
      ))}
    </div>
  );
}
