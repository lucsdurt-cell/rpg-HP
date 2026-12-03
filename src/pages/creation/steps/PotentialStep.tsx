import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { NumberField } from '@/components/forms/NumberField';
import { OptionCards } from '@/components/forms/OptionCards';
import { TextField } from '@/components/forms/TextField';
import { Select } from '@/components/ui/Select';
import { ATTRIBUTE_INFO, ATTRIBUTE_METHOD_INFO, KNOWLEDGE_LEVEL_INFO, POTENTIAL_INFO, toOptions } from '@/data/creation/options';
import { attributeBounds, attributesForMethod, attributeTotal, parseAttributeInput, pointBuySpent } from '@/engine/creation/attributes';
import { draftAge } from '@/engine/creation/defaults';
import { sectionRng } from '@/engine/creation/rng';
import { ATTRIBUTE_TECH_MAX, TEXT_MEDIUM } from '@/services/validation/creationSchemas';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import { useDraftEditor } from '../useDraftEditor';

export function PotentialStep() {
  const { draft, update, patch } = useDraftEditor();
  const { rules } = draft.campaign;
  const { potential, attributes, knowledge } = draft;
  const editable = attributes.method === 'custom' || attributes.method === 'point-buy';
  const { min, max } = attributeBounds(rules);
  const lock = (key: 'potential' | 'attributes', label: string) => (
    <LockToggle label={label} locked={draft.locks[key]} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, [key]: v } }))} />
  );

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Potencial" actions={lock('potential', 'Potencial')}
        description="O potencial é o teto de desenvolvimento a longo prazo, independente do poder atual. Potencial ilimitado não significa crescimento exponencial, aprendizado instantâneo, reserva infinita, maestria, invulnerabilidade ou imortalidade.">
        <OptionCards legend="Potencial" hideLegend columns={3} value={potential.tier}
          options={toOptions(POTENTIAL_INFO).map((o) => ({ ...o, disabled: o.value === 'unlimited' && !rules.allowUnlimitedPotential, disabledReason: 'Desativado nas regras desta campanha.' }))}
          onChange={(tier) => patch('potential', { tier })} />
        {potential.tier === 'custom' && (
          <div className="grid gap-4 sm:grid-cols-2">
            <NumberField label="Teto personalizado" description="Deixe vazio para nenhum teto." allowEmpty min={1} max={ATTRIBUTE_TECH_MAX}
              value={potential.customCeiling} onChange={(customCeiling) => patch('potential', { customCeiling })} />
            <TextField label="Anotações" value={potential.customNotes} maxLength={TEXT_MEDIUM} onChange={(customNotes) => patch('potential', { customNotes })} />
          </div>
        )}
        <p className="text-xs text-ink-muted">Crescimento exponencial: <strong>desativado</strong> (regra permanente). As fórmulas de progressão chegam na etapa 3.</p>
      </FormSection>

      <FormSection title="Atributos iniciais" actions={lock('attributes', 'Atributos')}
        description={`Limites desta campanha: ${min} a ${max}. A soma é sempre calculada a partir dos valores.`}>
        <OptionCards legend="Método" hideLegend columns={3} value={attributes.method}
          options={toOptions(ATTRIBUTE_METHOD_INFO)}
          onChange={(method) => patch('attributes', { method, values: attributesForMethod(method, { age: draftAge(draft), rules, rng: sectionRng(draft.seed, 'attributes'), current: attributes.values }) })} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {ATTRIBUTE_IDS.map((id) =>
            editable ? (
              <NumberField key={id} label={ATTRIBUTE_INFO[id].label} value={attributes.values[id]} min={min} max={max}
                parse={(raw) => parseAttributeInput(raw)} onChange={(v) => v !== null && patch('attributes', { values: { ...attributes.values, [id]: v } })} />
            ) : (
              <div key={id} className="flex flex-col gap-1 rounded-ww border border-line bg-bg-secondary/50 px-3 py-2">
                <span className="text-xs text-ink-muted">{ATTRIBUTE_INFO[id].label}</span>
                <span className="font-display text-lg tabular-nums text-ink">{attributes.values[id]}</span>
              </div>
            ),
          )}
        </div>
        <p role="status" className="rounded-ww border border-line bg-bg-secondary/60 px-3 py-2 text-sm text-ink">
          Total: <strong>{attributeTotal(attributes.values)}</strong>
          {attributes.method === 'point-buy' && <> · Pontos usados: {pointBuySpent(attributes.values, rules)} de {rules.pointBuyBudget}</>}
        </p>
        {!editable && <p className="text-xs text-ink-muted">Para editar valores individualmente, escolha “Distribuição de pontos” ou “Personalizado”.</p>}
      </FormSection>

      <FormSection title="Conhecimento inicial" description="Separado dos atributos. Um nascido trouxa de 11 anos pode não conhecer nenhum feitiço. O grimório chega na etapa 11.">
        <Select className="sm:max-w-md" label="Nível de conhecimento" value={knowledge.level} options={toOptions(KNOWLEDGE_LEVEL_INFO)} onChange={(level) => patch('knowledge', { level })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Disciplinas conhecidas" value={knowledge.subjects} maxLength={TEXT_MEDIUM} onChange={(subjects) => patch('knowledge', { subjects })} />
          <TextField label="Feitiços iniciais (registro)" value={knowledge.spells} maxLength={TEXT_MEDIUM} onChange={(spells) => patch('knowledge', { spells })} />
          <TextField label="Experiências anteriores" value={knowledge.experiences} maxLength={TEXT_MEDIUM} onChange={(experiences) => patch('knowledge', { experiences })} />
          <TextField label="Conhecimentos trouxas" value={knowledge.muggleKnowledge} maxLength={TEXT_MEDIUM} onChange={(muggleKnowledge) => patch('knowledge', { muggleKnowledge })} />
          <TextField label="Formação escolar" value={knowledge.schooling} maxLength={TEXT_MEDIUM} onChange={(schooling) => patch('knowledge', { schooling })} />
          <TextField label="Formação profissional" value={knowledge.profession} maxLength={TEXT_MEDIUM} onChange={(profession) => patch('knowledge', { profession })} />
        </div>
      </FormSection>
    </div>
  );
}
