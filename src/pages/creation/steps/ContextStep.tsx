import { ChipSelect } from '@/components/forms/ChipSelect';
import { DateField } from '@/components/forms/DateField';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { NumberField } from '@/components/forms/NumberField';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import {
  ANIMAGUS_STATUS_INFO, COMPANION_STATUS_INFO, HOUSE_PREFERENCE_INFO, MOTIVATION_INFO, PATRONUS_STATUS_INFO, SCENARIO_INFO, SCHOOL_INFO,
  WAND_STATUS_INFO, toOptions,
} from '@/data/creation/options';
import { ageAt, compareDates, describeSchoolStatus, schoolStatusAt } from '@/engine/creation/dates';
import { setAge } from '@/engine/creation/defaults';
import { TEXT_MEDIUM, TEXT_SHORT } from '@/services/validation/creationSchemas';
import { HOUSE_IDS } from '@/types/creationEnums';
import { HOUSE_LABEL } from '@/utils/format';
import { useDraftEditor } from '../useDraftEditor';

const AGE_PRESETS: Array<[string, number]> = [
  ['Infância (7)', 7], ['Antes de Hogwarts (10)', 10], ['1º ano (11)', 11], ['Ano posterior (14)', 14],
  ['Pós-formatura (18)', 18], ['Adulto (30)', 30], ['Velhice (70)', 70],
];

export function ContextStep() {
  const { draft, update, patch } = useDraftEditor();
  const c = draft.context;
  const valid = compareDates(c.birthDate, c.startDate) <= 0;
  const age = valid ? ageAt(c.birthDate, c.startDate) : null;
  const directAllowed = draft.campaign.modeId === 'sandbox' || draft.campaign.modeId === 'custom';
  const lock = (key: 'context' | 'motivations', label: string) => (
    <LockToggle label={label} locked={draft.locks[key]} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, [key]: v } }))} />
  );

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Datas e idade" actions={lock('context', 'Contexto')}
        description="A idade é sempre calculada a partir das datas (nunca armazenada). Ano letivo de Hogwarts: começa em 1º de setembro; ingresso aos 11 anos.">
        <div className="grid gap-4 lg:grid-cols-2">
          <DateField legend="Data de nascimento" value={c.birthDate} onChange={(birthDate) => patch('context', { birthDate })} />
          <DateField legend="Data inicial da campanha" value={c.startDate} onChange={(startDate) => patch('context', { startDate })} />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <NumberField className="w-40" label="Idade inicial" value={age} min={0} max={1000} onChange={(v) => v !== null && update((d) => setAge(d, v))} />
          <p role="status" className="pb-2 text-sm text-ink">
            {age === null ? 'Nascimento posterior à data inicial.' : describeSchoolStatus(schoolStatusAt(c.birthDate, c.startDate))}
          </p>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Idades sugeridas">
          {AGE_PRESETS.map(([label, a]) => (
            <Button key={a} size="sm" variant={age === a ? 'primary' : 'secondary'} aria-pressed={age === a} onClick={() => update((d) => setAge(d, a))}>{label}</Button>
          ))}
        </div>
      </FormSection>

      <FormSection title="Instituição e casa" description="Casa desejada e preferência declarada são registradas; a casa atribuída fica indefinida até a seleção na história.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Instituição de ensino" value={c.schoolId} options={toOptions(SCHOOL_INFO)} description={SCHOOL_INFO[c.schoolId].description}
            onChange={(schoolId) => patch('context', { schoolId })} />
          {c.schoolId === 'custom' && <TextField label="Instituição personalizada" value={c.customSchool} maxLength={TEXT_SHORT} onChange={(customSchool) => patch('context', { customSchool })} />}
          <Select label="Casa" value={c.housePreference}
            options={toOptions(HOUSE_PREFERENCE_INFO).map((o) => ({ ...o, disabled: o.value === 'direct-choice' && !directAllowed }))}
            onChange={(housePreference) => patch('context', { housePreference, directHouse: housePreference === 'direct-choice' ? c.directHouse ?? 'gryffindor' : null })} />
          {c.housePreference === 'direct-choice' && (
            <Select label="Casa escolhida" value={c.directHouse ?? 'gryffindor'} options={HOUSE_IDS.map((h) => ({ value: h, label: HOUSE_LABEL[h] }))}
              onChange={(directHouse) => patch('context', { directHouse })} />
          )}
        </div>
      </FormSection>

      <FormSection title="Cenário inicial" description="Ponto de partida estruturado para o mestre (etapa 6). Não é obrigatório começar pela carta.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Cenário" value={c.scenarioId} options={toOptions(SCENARIO_INFO)} onChange={(scenarioId) => patch('context', { scenarioId })} />
          {c.scenarioId === 'custom' && <TextField label="Localização personalizada" value={c.customLocation} maxLength={TEXT_SHORT} onChange={(customLocation) => patch('context', { customLocation })} />}
        </div>
      </FormSection>

      <FormSection title="Ambições e objetivos" actions={lock('motivations', 'Ambições')} description="Nenhuma ambição vira missão obrigatória.">
        <ChipSelect legend="Motivações" values={c.motivations} options={toOptions(MOTIVATION_INFO)}
          onChange={(m) => patch('context', { motivations: m.includes('story-reveals') && !c.motivations.includes('story-reveals') ? ['story-reveals'] : m.filter((x) => x !== 'story-reveals' || m.length === 1) })} />
        <TextField label="Motivação personalizada" value={c.customMotivation} maxLength={TEXT_SHORT} onChange={(customMotivation) => patch('context', { customMotivation })} />
        <TextField label="Objetivos iniciais" multiline value={c.initialGoals} maxLength={TEXT_MEDIUM} onChange={(initialGoals) => patch('context', { initialGoals })} />
      </FormSection>

      <FormSection title="Varinha, patrono, animagia e companheiros" description="Apenas preferências registradas: nada concede capacidade nem adiciona itens ao inventário.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Varinha" value={c.wand.status} options={toOptions(WAND_STATUS_INFO)} onChange={(status) => patch('context', { wand: { ...c.wand, status } })} />
          {(c.wand.status === 'previous' || c.wand.status === 'custom') && <TextField label="Descrição da varinha" value={c.wand.description} maxLength={TEXT_MEDIUM} onChange={(description) => patch('context', { wand: { ...c.wand, description } })} />}
          <Select label="Patrono" value={c.patronus.status} options={toOptions(PATRONUS_STATUS_INFO)} description="Preferência não é capacidade de conjurar."
            onChange={(status) => patch('context', { patronus: { ...c.patronus, status } })} />
          {c.patronus.status !== 'unknown' && <TextField label="Forma do patrono" value={c.patronus.form} maxLength={TEXT_SHORT} onChange={(form) => patch('context', { patronus: { ...c.patronus, form } })} />}
          <Select label="Animagia" value={c.animagus.status} options={toOptions(ANIMAGUS_STATUS_INFO)} onChange={(status) => patch('context', { animagus: { ...c.animagus, status } })} />
          {(c.animagus.status === 'desired-form' || c.animagus.status === 'previous-history') && <TextField label="Forma animal" value={c.animagus.form} maxLength={TEXT_SHORT} onChange={(form) => patch('context', { animagus: { ...c.animagus, form } })} />}
          <Select label="Companheiro" value={c.companion.status} options={toOptions(COMPANION_STATUS_INFO)} onChange={(status) => patch('context', { companion: { ...c.companion, status } })} />
          {(c.companion.status === 'existing' || c.companion.status === 'custom') && (
            <>
              <TextField label="Espécie" value={c.companion.species} maxLength={TEXT_SHORT} onChange={(species) => patch('context', { companion: { ...c.companion, species } })} />
              <TextField label="Nome do companheiro" value={c.companion.name} maxLength={TEXT_SHORT} onChange={(name) => patch('context', { companion: { ...c.companion, name } })} />
            </>
          )}
        </div>
      </FormSection>
    </div>
  );
}
