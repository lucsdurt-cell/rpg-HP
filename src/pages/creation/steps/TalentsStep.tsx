import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { RangeField } from '@/components/forms/RangeField';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import {
  AFFINITY_AREA_INFO, AFFINITY_LEVEL_LABEL, RARITY_INFO, SOURCE_CLASS_INFO, TALENT_CATEGORY_INFO, TALENT_SELECTION_INFO, toOptions,
} from '@/data/creation/options';
import { RARITY_COST, TALENTS } from '@/data/creation/talents';
import { newId } from '@/engine/creation/rng';
import { talentCount, talentPointsSpent, togglePick } from '@/engine/creation/talents';
import { TEXT_MEDIUM, TEXT_SHORT, type CustomTalent } from '@/services/validation/creationSchemas';
import { AFFINITY_AREA_IDS } from '@/types/creationEnums';
import { cn } from '@/utils/cn';
import { useDraftEditor } from '../useDraftEditor';

const emptyCustom = (): CustomTalent => ({
  id: newId('custom'), name: '', description: '', origin: '', desiredEffect: '', limitations: '', rarity: 'rare', manifestationCondition: '',
});
const levelOptions = ['-2', '-1', '0', '1', '2'].map((v) => ({ value: v, label: AFFINITY_LEVEL_LABEL[v] ?? v }));

export function TalentsStep() {
  const { draft, update, patch } = useDraftEditor();
  const t = draft.talents;
  const ts = draft.campaign.rules.talentSelection;
  const customAllowed = draft.campaign.rules.customTalents === 'allowed' && ts.allowCustom;
  const [custom, setCustom] = useState<CustomTalent>(emptyCustom);
  const lock = (key: 'talents' | 'affinities', label: string) => (
    <LockToggle label={label} locked={draft.locks[key]} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, [key]: v } }))} />
  );

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Talentos inatos" actions={lock('talents', 'Talentos')}
        description={<>Sistema: <strong>{TALENT_SELECTION_INFO[ts.system].label}</strong>. {TALENT_SELECTION_INFO[ts.system].description} Talentos existem desde o início, mas <strong>nunca</strong> concedem domínio: os efeitos chegam nas etapas indicadas.</>}>
        <p role="status" className="rounded-ww border border-line bg-bg-secondary/60 px-3 py-2 text-sm text-ink">
          Selecionados: {talentCount(t)} de no máximo {ts.max}
          {ts.system === 'balanced' && <> · Pontos: {talentPointsSpent(t)} de {ts.budget}</>}
          {talentCount(t) === 0 && ' · Nenhum talento (permitido)'}
        </p>
        <ul className="grid gap-3 md:grid-cols-2">
          {TALENTS.map((def) => {
            const pick = t.picks.find((p) => p.definitionId === def.id);
            const rareBlocked = !ts.allowRare && def.rarity !== 'common' && def.rarity !== 'uncommon';
            return (
              <li key={def.id} className={cn('flex flex-col gap-2 rounded-ww border p-3', pick ? 'border-accent bg-accent/10' : 'border-line bg-bg-secondary/50')}>
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-literary text-lg leading-tight text-ink">{def.name}</h4>
                  <Button size="sm" variant={pick ? 'primary' : 'secondary'} aria-pressed={Boolean(pick)} disabled={rareBlocked && !pick}
                    onClick={() => patch('talents', togglePick(t, def.id))}>
                    {pick ? 'Selecionado' : 'Selecionar'}<span className="ww-sr-only"> {def.name}</span>
                  </Button>
                </div>
                <p className="text-[0.7rem] uppercase tracking-wider text-ink-muted">
                  {RARITY_INFO[def.rarity].label} ({RARITY_COST[def.rarity]} pt) · {TALENT_CATEGORY_INFO[def.category].label} · {SOURCE_CLASS_INFO[def.sourceClass].label}
                </p>
                <p className="text-sm text-ink">{def.description}</p>
                <p className="text-xs text-ink-muted"><strong>Efeitos previstos:</strong> {def.effects} <em>(etapa {def.effectsStage})</em></p>
                <p className="text-xs text-ink-muted"><strong>Limitações:</strong> {def.limitations}</p>
                {rareBlocked && <p className="text-xs text-danger">Raros desativados nas regras desta campanha.</p>}
                {pick && ts.allowLatent && (
                  <Checkbox label="Latente (existe, mas o personagem ainda não sabe)" checked={pick.latent}
                    onChange={(latent) => patch('talents', { picks: t.picks.map((p) => (p.definitionId === def.id ? { ...p, latent } : p)) })} />
                )}
              </li>
            );
          })}
        </ul>
        <Select className="sm:max-w-sm" label="Talentos ocultos sorteados" description="Sorteados pela semente ao iniciar; ficam latentes e não aparecem na interface até serem descobertos."
          value={String(t.hiddenRandomCount)} options={['0', '1', '2', '3'].map((v) => ({ value: v, label: v === '0' ? 'Nenhum' : v }))}
          onChange={(v) => patch('talents', { hiddenRandomCount: Number(v) })} />
      </FormSection>

      <FormSection title="Talentos personalizados" description="Efeitos ficam pendentes de validação pelas regras e nunca executam código.">
        {!customAllowed ? (
          <p className="text-sm text-ink-muted">Desativados nas regras desta campanha (permitidos no modo sandbox ou nas regras avançadas).</p>
        ) : (
          <>
            {t.custom.length > 0 && (
              <ul className="flex flex-col gap-2">
                {t.custom.map((c) => (
                  <li key={c.id} className="flex items-start justify-between gap-2 rounded-ww border border-line p-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{c.name} <span className="text-xs font-normal text-ink-muted">· {RARITY_INFO[c.rarity].label}</span></p>
                      {c.description && <p className="text-sm text-ink-muted">{c.description}</p>}
                    </div>
                    <Button size="sm" variant="ghost" aria-label={`Remover ${c.name}`} leftIcon={<Trash2 aria-hidden className="size-4" />}
                      onClick={() => patch('talents', { custom: t.custom.filter((x) => x.id !== c.id) })}>Remover</Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField label="Nome do talento" value={custom.name} maxLength={TEXT_SHORT} onChange={(name) => setCustom({ ...custom, name })} />
              <Select label="Raridade" value={custom.rarity} options={toOptions(RARITY_INFO)} onChange={(rarity) => setCustom({ ...custom, rarity })} />
              <TextField label="Descrição" value={custom.description} maxLength={TEXT_MEDIUM} onChange={(description) => setCustom({ ...custom, description })} />
              <TextField label="Origem" value={custom.origin} maxLength={TEXT_SHORT} onChange={(origin) => setCustom({ ...custom, origin })} />
              <TextField label="Efeito desejado" value={custom.desiredEffect} maxLength={TEXT_MEDIUM} onChange={(desiredEffect) => setCustom({ ...custom, desiredEffect })} />
              <TextField label="Limitações" value={custom.limitations} maxLength={TEXT_MEDIUM} onChange={(limitations) => setCustom({ ...custom, limitations })} />
              <TextField className="sm:col-span-2" label="Condição de manifestação" value={custom.manifestationCondition} maxLength={TEXT_MEDIUM} onChange={(manifestationCondition) => setCustom({ ...custom, manifestationCondition })} />
            </div>
            <Button className="w-fit" leftIcon={<Plus aria-hidden className="size-4" />} disabled={!custom.name.trim() || t.custom.length >= 10}
              onClick={() => { patch('talents', { custom: [...t.custom, { ...custom, name: custom.name.trim() }] }); setCustom(emptyCustom()); }}>
              Adicionar talento personalizado
            </Button>
          </>
        )}
      </FormSection>

      <FormSection title="Afinidades mágicas" actions={lock('affinities', 'Afinidades')}
        description="Facilidades e dificuldades naturais, separadas dos talentos. Afinidade não é conhecimento: nenhuma disciplina é aprendida aqui.">
        <RangeField className="sm:max-w-sm" label="Afinidade geral" min={-2} max={2} value={draft.affinities.general}
          valueText={(v) => AFFINITY_LEVEL_LABEL[String(v)] ?? String(v)} onChange={(general) => patch('affinities', { general })} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AFFINITY_AREA_IDS.map((a) => (
            <Select key={a} label={AFFINITY_AREA_INFO[a].label} value={String(draft.affinities.areas[a])} options={levelOptions}
              onChange={(v) => patch('affinities', { areas: { ...draft.affinities.areas, [a]: Number(v) } })} />
          ))}
        </div>
      </FormSection>
    </div>
  );
}
