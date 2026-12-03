import { useState } from 'react';
import { Save } from 'lucide-react';
import { ChipSelect } from '@/components/forms/ChipSelect';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { POLICY_OPTIONS, STOP_OPTIONS, type AutomationView } from '@/engine/time/presentation/advanceView';
import { POLICY_SAME_MECHANICS } from '@/engine/time/presentation/labels';
import type { AutomationSettings, StopCategory } from '@/services/validation/timeSchemas';

export interface AutomationPanelProps {
  view: AutomationView;
  onSave: (settings: AutomationSettings) => void;
  busy: boolean;
}

/** Automação das rotinas e padrões dos avanços (salvos na campanha pelo comando set-automation). */
export function AutomationPanel({ view, onSave, busy }: AutomationPanelProps) {
  const [draft, setDraft] = useState<AutomationSettings>(view.settings);
  const [base, setBase] = useState(view.settings);
  // Novo estado salvo (outra aba, outro comando): o rascunho acompanha.
  if (base !== view.settings) {
    setBase(view.settings);
    setDraft(view.settings);
  }
  const dirty = JSON.stringify(draft) !== JSON.stringify(view.settings);
  const policy = POLICY_OPTIONS.find((o) => o.value === draft.defaultPolicy);
  return (
    <section aria-label="Automação" className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {view.toggles.map((t) => (
          <Switch key={t.key} label={t.label} description={t.description} checked={draft[t.key]} onChange={(checked) => setDraft({ ...draft, [t.key]: checked })} />
        ))}
      </div>
      <Select
        label="Política padrão dos avanços"
        value={draft.defaultPolicy}
        options={POLICY_OPTIONS}
        onChange={(defaultPolicy) => setDraft({ ...draft, defaultPolicy })}
        description={policy?.description}
        className="max-w-md"
      />
      <ChipSelect<StopCategory>
        legend="Paradas padrão (política personalizada)"
        values={draft.stopOn}
        options={STOP_OPTIONS}
        onChange={(stopOn) => setDraft({ ...draft, stopOn })}
        description="Acontecimentos críticos e decisões obrigatórias sempre interrompem, em qualquer política."
      />
      <p className="text-xs text-ink-muted">{POLICY_SAME_MECHANICS}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" leftIcon={<Save aria-hidden className="size-4" />} disabled={!dirty} loading={busy} loadingLabel="Salvando…" onClick={() => onSave(draft)}>
          Salvar automação
        </Button>
        <Button variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(view.settings)}>
          Descartar alterações
        </Button>
      </div>
    </section>
  );
}
