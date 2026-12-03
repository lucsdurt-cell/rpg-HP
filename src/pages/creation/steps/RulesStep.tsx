import type { ReactNode } from 'react';
import { FormSection } from '@/components/forms/FormSection';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import * as O from '@/data/creation/options';
import { updateRules } from '@/engine/creation/defaults';
import { ATTRIBUTE_TECH_MAX, TEXT_MEDIUM, TEXT_SHORT, type CampaignRules } from '@/services/validation/creationSchemas';
import { useDraftEditor } from '../useDraftEditor';

const stageNote = (key: string) => {
  const s = O.RULE_APPLIES_AT[key];
  return s && s > 2 ? `Registrada agora; aplicada a partir da etapa ${s}.` : undefined;
};

export function RulesStep() {
  const { draft, update, patchCampaign } = useDraftEditor();
  const { rules, narrative, showAdvanced } = draft.campaign;
  const set = (patch: Partial<CampaignRules>) => update((d) => updateRules(d, patch));
  const rule = <K extends keyof CampaignRules>(key: K, label: string, info: Record<string, { label: string; description?: string }>): ReactNode => (
    <Select label={label} value={rules[key] as string} options={O.toOptions(info)} description={stageNote(key as string)}
      onChange={(v) => set({ [key]: v } as Partial<CampaignRules>)} />
  );
  const setNarr = (patch: Partial<typeof narrative>) => patchCampaign({ narrative: { ...narrative, ...patch } });

  return (
    <div className="flex flex-col gap-8">
      <Switch label="Mostrar regras avançadas" checked={showAdvanced} onChange={(v) => patchCampaign({ showAdvanced: v })}
        description={`Os valores do modo “${O.MODE_INFO[draft.campaign.modeId].label}” já estão aplicados. Alterar uma regra marca o modo como modificado.`} />

      {showAdvanced && (
        <>
          <FormSection title="Progressão e desafio">
            <div className="grid gap-4 sm:grid-cols-2">
              {rule('progression', 'Progressão', O.PROGRESSION_INFO)}
              {rule('difficulty', 'Dificuldade', O.DIFFICULTY_INFO)}
              {rule('mortality', 'Mortalidade', O.MORTALITY_INFO)}
              {rule('aging', 'Envelhecimento', O.AGING_INFO)}
              {rule('saving', 'Salvamento', O.SAVING_INFO)}
              {rule('economy', 'Economia', O.ECONOMY_INFO)}
            </div>
            <Switch label="Ferimentos persistentes" checked={rules.persistentInjuries} onChange={(persistentInjuries) => set({ persistentInjuries })} description={stageNote('persistentInjuries')} />
            <Switch label="Recursos limitados" checked={rules.limitedResources} onChange={(limitedResources) => set({ limitedResources })} description={stageNote('limitedResources')} />
          </FormSection>

          <FormSection title="Mundo e cânone">
            <div className="grid gap-4 sm:grid-cols-2">
              {rule('canonFidelity', 'Fidelidade ao cânone', O.CANON_FIDELITY_INFO)}
              {rule('historyChanges', 'Alterações históricas', O.HISTORY_CHANGE_INFO)}
              {rule('relationships', 'Relacionamentos', O.RELATIONSHIP_DEPTH_INFO)}
              {rule('npcAutonomy', 'Autonomia dos NPCs', O.NPC_AUTONOMY_INFO)}
              {rule('eventFrequency', 'Frequência de acontecimentos', O.EVENT_FREQUENCY_INFO)}
              {rule('originalMagic', 'Magia original', O.ORIGINAL_MAGIC_INFO)}
              {rule('spoilers', 'Spoilers', O.SPOILER_INFO)}
              {rule('narrativeFreedom', 'Liberdade narrativa', O.NARRATIVE_FREEDOM_INFO)}
              {rule('metaKnowledge', 'Conhecimento metanarrativo', O.META_KNOWLEDGE_INFO)}
            </div>
            {rules.metaKnowledge === 'character-knows' && (
              <TextField label="Origem narrativa do conhecimento prévio" required value={rules.metaKnowledgeOrigin} maxLength={TEXT_MEDIUM}
                onChange={(metaKnowledgeOrigin) => set({ metaKnowledgeOrigin })} description="NPCs nunca sabem que o jogador conhece o futuro." />
            )}
          </FormSection>

          <FormSection title="Criação de personagem">
            <div className="flex flex-col gap-3">
              <Switch label="Aparência fantástica" checked={rules.allowFantasticAppearance} onChange={(allowFantasticAppearance) => set({ allowFantasticAppearance })} />
              <Switch label="Origens incomuns" checked={rules.allowUnusualOrigins} onChange={(allowUnusualOrigins) => set({ allowUnusualOrigins })} />
              <Switch label="Potencial ilimitado" checked={rules.allowUnlimitedPotential} onChange={(allowUnlimitedPotential) => set({ allowUnlimitedPotential })} />
              <Switch label="Atributos fora dos limites comuns" checked={rules.allowCustomAttributes} onChange={(allowCustomAttributes) => set({ allowCustomAttributes })} />
              <Switch label="Talentos personalizados" checked={rules.customTalents === 'allowed'}
                onChange={(on) => set({ customTalents: on ? 'allowed' : 'disabled', talentSelection: { ...rules.talentSelection, allowCustom: on } })} />
              <Switch label="Crescimento exponencial" checked={false} disabled onChange={() => undefined} description="Sempre desativado: potencial ilimitado não significa crescimento exponencial." />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <NumberField label="Atributo mínimo" min={0} max={ATTRIBUTE_TECH_MAX} value={rules.attributeMin} onChange={(v) => v !== null && set({ attributeMin: v })} />
              <NumberField label="Atributo máximo" min={1} max={ATTRIBUTE_TECH_MAX} value={rules.attributeMax} onChange={(v) => v !== null && set({ attributeMax: v })} />
              <NumberField label="Pontos de atributo" min={0} max={1000} value={rules.pointBuyBudget} onChange={(v) => v !== null && set({ pointBuyBudget: v })} />
            </div>
          </FormSection>

          <FormSection title="Seleção de talentos">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Select label="Sistema" value={rules.talentSelection.system} options={O.toOptions(O.TALENT_SELECTION_INFO)}
                onChange={(system) => set({ talentSelection: { ...rules.talentSelection, system } })} />
              <NumberField label="Orçamento (pontos)" min={0} max={100} value={rules.talentSelection.budget} onChange={(v) => v !== null && set({ talentSelection: { ...rules.talentSelection, budget: v } })} />
              <NumberField label="Mínimo de talentos" min={0} max={20} value={rules.talentSelection.min} onChange={(v) => v !== null && set({ talentSelection: { ...rules.talentSelection, min: v } })} />
              <NumberField label="Máximo de talentos" min={0} max={20} value={rules.talentSelection.max} onChange={(v) => v !== null && set({ talentSelection: { ...rules.talentSelection, max: v } })} />
            </div>
            <div className="flex flex-col gap-3">
              <Switch label="Talentos raros" checked={rules.talentSelection.allowRare} onChange={(allowRare) => set({ talentSelection: { ...rules.talentSelection, allowRare } })} />
              <Switch label="Ausência de talentos" checked={rules.talentSelection.allowNone} onChange={(allowNone) => set({ talentSelection: { ...rules.talentSelection, allowNone } })} />
              <Switch label="Combinações excepcionais" checked={rules.talentSelection.allowExceptionalCombos} description="Dois ou mais talentos muito raros/lendários."
                onChange={(allowExceptionalCombos) => set({ talentSelection: { ...rules.talentSelection, allowExceptionalCombos } })} />
              <Switch label="Talentos latentes" checked={rules.talentSelection.allowLatent} onChange={(allowLatent) => set({ talentSelection: { ...rules.talentSelection, allowLatent } })} />
            </div>
          </FormSection>
        </>
      )}

      <FormSection title="Preferências narrativas" description={`Não alteram a matemática do jogo; aplicadas pelo mestre a partir da etapa 6. A ação personalizada estará sempre disponível.`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Detalhamento" value={narrative.detail} options={O.toOptions(O.NARRATIVE_DETAIL_INFO)} onChange={(detail) => setNarr({ detail })} />
          <Select label="Estilo" value={narrative.style} options={O.toOptions(O.NARRATIVE_STYLE_INFO)} onChange={(style) => setNarr({ style })} />
          {narrative.style === 'custom' && <TextField label="Estilo personalizado" value={narrative.customStyle} maxLength={TEXT_SHORT} onChange={(customStyle) => setNarr({ customStyle })} />}
          <Select label="Diálogos" value={narrative.dialogues} options={O.toOptions(O.DIALOGUE_INFO)} onChange={(dialogues) => setNarr({ dialogues })} />
          <Select label="Ritmo" value={narrative.pacing} options={O.toOptions(O.PACING_INFO)} onChange={(pacing) => setNarr({ pacing })} />
          <Select label="Escolhas sugeridas" value={narrative.choices} options={O.toOptions(O.CHOICE_AMOUNT_INFO)} onChange={(choices) => setNarr({ choices })} />
          <Select label="Perspectiva" value={narrative.perspective} options={O.toOptions(O.PERSPECTIVE_INFO)} onChange={(perspective) => setNarr({ perspective })} />
        </div>
      </FormSection>
    </div>
  );
}
