import { Wand2 } from 'lucide-react';
import { FormSection } from '@/components/forms/FormSection';
import { LockToggle } from '@/components/forms/LockToggle';
import { TextField } from '@/components/forms/TextField';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { NAME_CULTURES } from '@/data/creation/names';
import { findNationality, NATIONALITIES } from '@/data/creation/nationalities';
import { GENDER_INFO, PRONOUN_INFO, toOptions } from '@/data/creation/options';
import { suggestName } from '@/engine/creation/generator';
import { newSeed } from '@/engine/creation/rng';
import { TEXT_SHORT } from '@/services/validation/creationSchemas';
import { useDraftEditor } from '../useDraftEditor';

const natOptions = NATIONALITIES.map((n) => ({ value: n.id, label: n.label }));

export function IdentityStep() {
  const { draft, update, patch } = useDraftEditor();
  const id = draft.identity;
  const lock = (key: 'name' | 'nationality') => (
    <LockToggle label={key === 'name' ? 'Nome' : 'Nacionalidade'} locked={draft.locks[key]} onChange={(v) => update((d) => ({ ...d, locks: { ...d.locks, [key]: v } }))} />
  );
  const fullName = [id.firstName, id.lastName].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-8">
      <FormSection title="Nome" description="Aceita acentos, caracteres internacionais e nomes compostos." actions={lock('name')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Nome" required value={id.firstName} maxLength={TEXT_SHORT} onChange={(firstName) => patch('identity', { firstName })}
            error={id.firstName.trim() ? undefined : 'Obrigatório para iniciar a campanha.'} />
          <TextField label="Sobrenome" value={id.lastName} maxLength={TEXT_SHORT} onChange={(lastName) => patch('identity', { lastName })} />
          <TextField label="Apelido" value={id.nickname} maxLength={TEXT_SHORT} onChange={(nickname) => patch('identity', { nickname })} />
          <div className="flex flex-col gap-1.5">
            <p className="text-sm font-medium text-ink">Nome completo</p>
            <p className="flex h-10 items-center rounded-ww border border-dashed border-line px-3 text-ink-muted">{fullName || '—'}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Select label="Cultura dos nomes sugeridos" value={id.nameCultureId} options={NAME_CULTURES.map((c) => ({ value: c.id, label: c.label }))}
            onChange={(nameCultureId) => patch('identity', { nameCultureId })} />
          <Button leftIcon={<Wand2 aria-hidden className="size-4" />} onClick={() => patch('identity', suggestName(id.nameCultureId, id.gender, newSeed()))}>Sugerir nome</Button>
        </div>
      </FormSection>

      <FormSection title="Gênero e pronomes">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Gênero" value={id.gender} options={toOptions(GENDER_INFO)} onChange={(gender) => patch('identity', { gender })} />
          {id.gender === 'other' && <TextField label="Gênero (descrição)" value={id.customGender} maxLength={TEXT_SHORT} onChange={(customGender) => patch('identity', { customGender })} />}
          <Select label="Pronomes" value={id.pronouns} options={toOptions(PRONOUN_INFO)} onChange={(pronouns) => patch('identity', { pronouns })} />
          {id.pronouns === 'custom' && <TextField label="Pronomes personalizados" value={id.customPronouns} maxLength={TEXT_SHORT} onChange={(customPronouns) => patch('identity', { customPronouns })} />}
        </div>
      </FormSection>

      <FormSection title="Nacionalidade e idiomas" description="A nacionalidade não altera personalidade nem talentos." actions={lock('nationality')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Nacionalidade" value={id.nationalityId} options={natOptions}
            onChange={(nationalityId) => {
              const nat = findNationality(nationalityId);
              patch('identity', { nationalityId, ...(nat && nat.language ? { primaryLanguage: nat.language, nameCultureId: nat.nameCultureId } : {}) });
            }} />
          <Select label="País de nascimento" value={id.birthCountryId} options={natOptions} onChange={(birthCountryId) => patch('identity', { birthCountryId })} />
          <TextField label="Cidade de nascimento" value={id.birthCity} maxLength={TEXT_SHORT} onChange={(birthCity) => patch('identity', { birthCity })} />
          <TextField label="Residência atual" value={id.residence} maxLength={TEXT_SHORT} onChange={(residence) => patch('identity', { residence })} />
          <TextField label="Idioma principal" value={id.primaryLanguage} maxLength={TEXT_SHORT} onChange={(primaryLanguage) => patch('identity', { primaryLanguage })} />
          <TextField label="Idiomas adicionais" description="Separe por vírgulas (até 12)." value={id.additionalLanguages.join(', ')} maxLength={240}
            onChange={(v) => patch('identity', { additionalLanguages: v.split(',').map((s) => s.trimStart().slice(0, TEXT_SHORT)).filter((s, i, a) => s !== '' || i === a.length - 1).slice(0, 12) })} />
        </div>
      </FormSection>
    </div>
  );
}
