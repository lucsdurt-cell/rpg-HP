import { ListOrdered, Pencil, Plus } from 'lucide-react';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import type { MethodRowView, SequenceGroupView } from '@/engine/time/presentation/methodsView';

export interface MethodsPanelProps {
  methods: readonly MethodRowView[];
  sequences: readonly SequenceGroupView[];
  busyKey: string | null;
  disabled: boolean;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onSequence: (id: string) => void;
}

/** Aba "Métodos de treino": métodos da etapa 3 e as sequências de fases criadas a partir deles (§32). */
export function MethodsPanel({ methods, sequences, busyKey, disabled, onCreate, onEdit, onSequence }: MethodsPanelProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="max-w-2xl text-sm text-ink-secondary">
          Um método descreve como treinar (etapas, revisão, descanso). Use-o numa rotina de treino ou transforme as etapas numa sequência de fases distribuída ao longo dos dias.
        </p>
        <Button variant="primary" size="sm" leftIcon={<Plus aria-hidden className="size-3.5" />} onClick={onCreate} disabled={disabled || !!busyKey}>
          Novo método
        </Button>
      </div>
      <section aria-label="Métodos de treino">
        {methods.length === 0 ? (
          <EmptyState compact title="Nenhum método criado" description="Crie um método para usá-lo nas rotinas de treino." />
        ) : (
          <ul className="flex flex-col gap-3">
            {methods.map((m) => (
              <li key={m.id} className="rounded-ww border border-line bg-surface p-3">
                <p className="font-medium text-ink">{m.name}</p>
                <p className="text-sm text-ink">Etapas: {m.steps}</p>
                {m.objectives && <p className="text-sm text-ink-secondary">Objetivos: {m.objectives}</p>}
                <p className="text-xs text-ink-muted">{m.effect}</p>
                {m.notes.map((n) => <p key={n} className="text-xs text-warning">{n}</p>)}
                <p className="text-xs text-ink-muted">{m.observed}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" leftIcon={<Pencil aria-hidden className="size-3.5" />} aria-label={`Editar o método ${m.name}`} onClick={() => onEdit(m.id)} disabled={disabled || !!busyKey}>
                    Editar
                  </Button>
                  <Button size="sm" variant="secondary" leftIcon={<ListOrdered aria-hidden className="size-3.5" />} aria-label={`Criar sequência de fases: ${m.name}`} onClick={() => onSequence(m.id)} disabled={disabled || !!busyKey}>
                    Criar sequência
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      {sequences.length > 0 && (
        <section aria-label="Sequências de fases">
          <h3 className="mb-2 font-display text-lg text-heading">Sequências</h3>
          <ul className="flex flex-col gap-3">
            {sequences.map((s) => (
              <li key={s.id} className="rounded-ww border border-line bg-surface p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-ink">{s.methodName}</p>
                  {!s.methodExists && <Badge tone="warning">Método não encontrado</Badge>}
                </div>
                <p className="text-sm text-ink-secondary">{s.summary}</p>
                <ol className="mt-1 list-decimal pl-5 text-sm text-ink">
                  {s.phases.map((p) => (
                    <li key={p.routineId}>{p.label} — {p.done} sessão(ões)</li>
                  ))}
                </ol>
                <p className="mt-1 text-xs text-ink-muted">Cada fase é uma rotina: pause, edite ou abandone na aba "Atuais".</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
