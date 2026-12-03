import { ChipSelect } from '@/components/forms/ChipSelect';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { RangeField } from '@/components/forms/RangeField';
import { TextField } from '@/components/forms/TextField';
import { Select } from '@/components/ui/Select';
import { ARCHETYPES } from '@/data/creation/archetypes';
import { FEAR_INFO, TRAIT_INFO, VALUE_INFO, toOptions } from '@/data/creation/options';
import { applyArchetype } from '@/engine/creation/defaults';
import { TEXT_SHORT } from '@/services/validation/creationSchemas';
import { TRAIT_IDS } from '@/types/creationEnums';
import { useDraftEditor } from '../useDraftEditor';

const traitText = (v: number) => (v <= 20 ? `${v} · muito baixa` : v <= 40 ? `${v} · baixa` : v < 60 ? `${v} · moderada` : v < 80 ? `${v} · alta` : `${v} · muito alta`);

export function PersonalityStep() {
  const { draft, update, patch } = useDraftEditor();
  const p = draft.personality;
  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Traços de personalidade"
        description="Traços independentes de 0 a 100. Não são poder, nunca bloqueiam ações e poderão evoluir com a história."
        actions={<LockToggle label="Personalidade" locked={draft.locks.personality} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, personality: v } }))} />}>
        <Select className="sm:max-w-sm" label="Arquétipo (opcional)" description="Apenas preenche valores sugeridos; ajuste à vontade."
          value={p.archetypeId} options={ARCHETYPES.map((a) => ({ value: a.id, label: `${a.label}${a.id !== 'custom' ? ` — ${a.description}` : ''}` }))}
          onChange={(id) => patch('personality', applyArchetype(p, id))} />
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {TRAIT_IDS.map((t) => (
            <RangeField key={t} label={TRAIT_INFO[t].label} min={0} max={100} value={p.traits[t]} valueText={traitText}
              onChange={(v) => patch('personality', { traits: { ...p.traits, [t]: v } })} />
          ))}
        </div>
      </FormSection>

      <FormSection title="Valores e medos" description="Nenhum valor ou medo vira missão obrigatória.">
        <ChipSelect legend="Valores" max={5} values={p.values} options={toOptions(VALUE_INFO)} onChange={(values) => patch('personality', { values })} />
        <TextField label="Valores personalizados" description="Separe por vírgulas (até 6)." value={p.customValues.join(', ')} maxLength={240}
          onChange={(v) => patch('personality', { customValues: v.split(',').map((s) => s.trimStart().slice(0, TEXT_SHORT)).slice(0, 6) })} />
        <ChipSelect legend="Medos" values={p.fears} options={toOptions(FEAR_INFO)}
          onChange={(fears) => patch('personality', { fears: fears.includes('none-declared') && !p.fears.includes('none-declared') ? ['none-declared'] : fears.filter((f) => f !== 'none-declared' || fears.length === 1) })} />
        <TextField label="Medo personalizado" value={p.customFear} maxLength={TEXT_SHORT} onChange={(customFear) => patch('personality', { customFear })} />
      </FormSection>
    </div>
  );
}
