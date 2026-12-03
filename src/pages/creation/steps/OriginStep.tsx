import { Plus, RefreshCw, Trash2 } from 'lucide-react';
import { ChipSelect } from '@/components/forms/ChipSelect';
import { DateField } from '@/components/forms/DateField';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { NumberField } from '@/components/forms/NumberField';
import { OptionCards } from '@/components/forms/OptionCards';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Select } from '@/components/ui/Select';
import { NATIONALITIES } from '@/data/creation/nationalities';
import {
  ANCESTRY_INFO, BOND_INFO, FAMILY_CLIMATE_INFO, FAMILY_CONDITION_INFO, FAMILY_SETUP_INFO, KINSHIP_INFO, LIFE_STATUS_INFO,
  MAGICAL_STATUS_INFO, SOCIOECONOMIC_INFO, toOptions,
} from '@/data/creation/options';
import { KNUTS_PER_GALLEON, socioeconomicDefaults } from '@/engine/creation/defaults';
import { emptyFamilyMember, generateFamily } from '@/engine/creation/family';
import { newId } from '@/engine/creation/rng';
import { MONEY_TECH_MAX, TEXT_MEDIUM, TEXT_SHORT, type FamilyMember } from '@/services/validation/creationSchemas';
import { useDraftEditor } from '../useDraftEditor';

const galleons = (knuts: number) => Math.floor(knuts / KNUTS_PER_GALLEON);
const MAX_GALLEONS = Math.floor(MONEY_TECH_MAX / KNUTS_PER_GALLEON);

export function OriginStep() {
  const { draft, update, patch } = useDraftEditor();
  const o = draft.origin;
  const socio = o.socioeconomic;
  const setMembers = (members: FamilyMember[]) => patch('origin', { members });
  const editMember = (id: string, value: Partial<FamilyMember>) => setMembers(o.members.map((m) => (m.id === id ? { ...m, ...value } : m)));
  const setSocio = (value: Partial<typeof socio>) => patch('origin', { socioeconomic: { ...socio, ...value, level: value.level ?? 'custom' } });

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Origem mágica" description="Ascendência é separada da estrutura familiar. Nenhuma origem altera o potencial mágico."
        actions={<LockToggle label="Família e origem" locked={draft.locks.family} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, family: v } }))} />}>
        <OptionCards legend="Ascendência" hideLegend value={o.ancestry} options={toOptions(ANCESTRY_INFO)} onChange={(ancestry) => patch('origin', { ancestry })} />
        {(o.ancestry === 'custom' || o.ancestry === 'unknown') && (
          <TextField label="Detalhes da origem" value={o.ancestryDetail} maxLength={TEXT_MEDIUM} onChange={(ancestryDetail) => patch('origin', { ancestryDetail })} />
        )}
        <ChipSelect legend="Condições familiares" values={o.conditions} options={toOptions(FAMILY_CONDITION_INFO)} onChange={(conditions) => patch('origin', { conditions })} />
      </FormSection>

      <FormSection title="Família inicial" description="Sem tragédias forçadas: falecimentos só ocorrem se você escolher. A simulação familiar chega na etapa 18.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Situação familiar" value={o.climate} options={toOptions(FAMILY_CLIMATE_INFO)} onChange={(climate) => patch('origin', { climate })} />
          {o.climate === 'custom' && <TextField label="Situação personalizada" value={o.customClimate} maxLength={TEXT_SHORT} onChange={(customClimate) => patch('origin', { customClimate })} />}
        </div>
        <OptionCards legend="Montagem da família" columns={3} value={o.familySetup} options={toOptions(FAMILY_SETUP_INFO)} onChange={(familySetup) => patch('origin', { familySetup })} />
        <div className="flex flex-wrap gap-2">
          {o.familySetup !== 'custom' && (
            <Button leftIcon={<RefreshCw aria-hidden className="size-4" />} onClick={() => setMembers(generateFamily({ ...draft, seed: `${draft.seed}:${Date.now()}` }))}>
              {o.members.length > 0 ? 'Gerar outra família' : 'Gerar família'}
            </Button>
          )}
          {o.familySetup !== 'generated' && (
            <Button leftIcon={<Plus aria-hidden className="size-4" />}
              onClick={() => setMembers([...o.members, { ...emptyFamilyMember(newId('fam'), 'other', draft.identity.nationalityId), lastName: draft.identity.lastName }])}>
              Adicionar familiar
            </Button>
          )}
        </div>
        {o.members.length === 0 ? (
          <p className="text-sm text-ink-muted">
            {o.familySetup === 'generated' ? 'Nenhum familiar gerado ainda. Se você não gerar, a família será criada automaticamente ao iniciar a campanha.' : 'Nenhum familiar cadastrado.'}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {o.members.map((m) => (
              <li key={m.id} className="rounded-ww border border-line bg-bg-secondary/50 p-3">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="font-literary text-lg text-ink">{[m.firstName, m.lastName].filter(Boolean).join(' ') || 'Familiar sem nome'} <span className="text-sm text-ink-muted">· {KINSHIP_INFO[m.kinship].label}</span></p>
                  <Button size="sm" variant="ghost" aria-label={`Remover ${m.firstName || 'familiar'}`} leftIcon={<Trash2 aria-hidden className="size-4" />}
                    onClick={() => setMembers(o.members.filter((x) => x.id !== m.id))}>Remover</Button>
                </div>
                {o.familySetup !== 'generated' && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <TextField label="Nome" value={m.firstName} maxLength={TEXT_SHORT} onChange={(firstName) => editMember(m.id, { firstName })} />
                    <TextField label="Sobrenome" value={m.lastName} maxLength={TEXT_SHORT} onChange={(lastName) => editMember(m.id, { lastName })} />
                    <Select label="Parentesco" value={m.kinship} options={toOptions(KINSHIP_INFO)} onChange={(kinship) => editMember(m.id, { kinship })} />
                    <Select label="Condição mágica" value={m.magicalStatus} options={toOptions(MAGICAL_STATUS_INFO)} onChange={(magicalStatus) => editMember(m.id, { magicalStatus })} />
                    <Select label="Estado" value={m.lifeStatus} options={toOptions(LIFE_STATUS_INFO)} onChange={(lifeStatus) => editMember(m.id, { lifeStatus })} />
                    <Select label="Relação com o protagonista" value={m.bond} options={toOptions(BOND_INFO)} onChange={(bond) => editMember(m.id, { bond })} />
                    <Select label="Nacionalidade" value={m.nationalityId} options={NATIONALITIES.map((n) => ({ value: n.id, label: n.label }))} onChange={(nationalityId) => editMember(m.id, { nationalityId })} />
                    <TextField label="Ocupação" value={m.occupation} maxLength={TEXT_SHORT} onChange={(occupation) => editMember(m.id, { occupation })} />
                    <TextField label="Personalidade resumida" value={m.personalitySummary} maxLength={TEXT_MEDIUM} onChange={(personalitySummary) => editMember(m.id, { personalitySummary })} />
                    <div className="sm:col-span-2 lg:col-span-3 flex flex-col gap-2">
                      <Checkbox label="Data de nascimento conhecida" checked={m.birthDate !== null}
                        onChange={(on) => editMember(m.id, { birthDate: on ? { year: draft.context.birthDate.year - 30, month: 1, day: 1 } : null })} />
                      {m.birthDate && <DateField legend="Nascimento" value={m.birthDate} onChange={(birthDate) => editMember(m.id, { birthDate })} />}
                    </div>
                    <TextField className="sm:col-span-2 lg:col-span-3" label="Descrição" value={m.description} maxLength={TEXT_MEDIUM} onChange={(description) => editMember(m.id, { description })} />
                  </div>
                )}
                {o.familySetup === 'generated' && (
                  <p className="text-sm text-ink-muted">
                    {MAGICAL_STATUS_INFO[m.magicalStatus].label} · {LIFE_STATUS_INFO[m.lifeStatus].label} · relação {BOND_INFO[m.bond].label.toLowerCase()}
                    {m.occupation && ` · ${m.occupation}`}
                    {m.birthDate && ` · nascido(a) em ${m.birthDate.year}`}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </FormSection>

      <FormSection title="Condição socioeconômica" description="Não determina personalidade nem potencial. Valores guardados em nuques inteiros (1 galeão = 17 sicles = 493 nuques); a economia completa chega na etapa 16.">
        <Select className="sm:max-w-xs" label="Condição" value={socio.level} options={toOptions(SOCIOECONOMIC_INFO)}
          onChange={(level) => patch('origin', { socioeconomic: socioeconomicDefaults(level, socio) })} />
        {socio.level === 'custom' && <TextField label="Descrição da condição" value={socio.customLabel} maxLength={TEXT_SHORT} onChange={(customLabel) => setSocio({ customLabel })} />}
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField label="Patrimônio familiar" suffix="galeões" min={0} max={MAX_GALLEONS} value={galleons(socio.familyWealthKnuts)}
            onChange={(v) => setSocio({ familyWealthKnuts: (v ?? 0) * KNUTS_PER_GALLEON, level: socio.level === 'custom' ? 'custom' : socio.level })} />
          <NumberField label="Renda familiar mensal" suffix="galeões" min={0} max={MAX_GALLEONS} value={galleons(socio.familyIncomeKnutsPerMonth)}
            onChange={(v) => setSocio({ familyIncomeKnutsPerMonth: (v ?? 0) * KNUTS_PER_GALLEON, level: socio.level === 'custom' ? 'custom' : socio.level })} />
          <NumberField label="Dinheiro pessoal" suffix="galeões" min={0} max={MAX_GALLEONS} value={galleons(socio.personalMoneyKnuts)}
            onChange={(v) => setSocio({ personalMoneyKnuts: (v ?? 0) * KNUTS_PER_GALLEON, level: socio.level === 'custom' ? 'custom' : socio.level })} />
        </div>
        <TextField label="Recursos acessíveis ao personagem" value={socio.accessibleResources} maxLength={TEXT_MEDIUM} onChange={(accessibleResources) => setSocio({ accessibleResources, level: socio.level })} />
      </FormSection>
    </div>
  );
}
