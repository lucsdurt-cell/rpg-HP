import { CharacterPortrait } from '@/components/ui/CharacterPortrait';
import { findEra } from '@/data/creation/eras';
import { findNationality } from '@/data/creation/nationalities';
import { ANCESTRY_INFO, MODE_INFO, POTENTIAL_INFO, SCHOOL_INFO } from '@/data/creation/options';
import { findTalent } from '@/data/creation/talents';
import { attributeTotal } from '@/engine/creation/attributes';
import { ageAt, describeSchoolStatus, schoolStatusAt } from '@/engine/creation/dates';
import type { CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { usePortraitUrl } from './usePortraitUrl';

/** Prévia compacta do personagem (somente leitura). */
export function CharacterPreview({ draft }: { draft: CharacterCreationDraft }) {
  const name = [draft.identity.firstName, draft.identity.lastName].filter(Boolean).join(' ');
  const { birthDate, startDate } = draft.context;
  const age = ageAt(birthDate, startDate);
  const portraitUrl = usePortraitUrl(draft.appearance.portrait);
  const rows: Array<[string, string]> = [
    ['Idade', age >= 0 ? `${age} ${age === 1 ? 'ano' : 'anos'}` : '—'],
    ['Situação', age >= 0 ? describeSchoolStatus(schoolStatusAt(birthDate, startDate)) : '—'],
    ['Nacionalidade', findNationality(draft.identity.nationalityId)?.label ?? '—'],
    ['Origem', ANCESTRY_INFO[draft.origin.ancestry].label],
    ['Época', findEra(draft.campaign.eraId)?.label ?? '—'],
    ['Instituição', SCHOOL_INFO[draft.context.schoolId].label],
    ['Modo', `${MODE_INFO[draft.campaign.modeId].label}${draft.campaign.modeModified ? ' (modificado)' : ''}`],
    ['Potencial', POTENTIAL_INFO[draft.potential.tier].label],
    ['Atributos (total)', String(attributeTotal(draft.attributes.values))],
  ];
  const talents = [
    ...draft.talents.picks.map((p) => `${findTalent(p.definitionId)?.name ?? p.definitionId}${p.latent ? ' (latente)' : ''}`),
    ...draft.talents.custom.map((c) => `${c.name} (personalizado)`),
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <CharacterPortrait name={name || 'Sem nome'} src={draft.appearance.portrait.kind === 'none' ? null : portraitUrl} />
        <div className="min-w-0">
          <p className="truncate font-literary text-xl text-ink">{name || 'Personagem sem nome'}</p>
          {draft.identity.nickname && <p className="truncate text-xs text-ink-muted">“{draft.identity.nickname}”</p>}
        </div>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-muted">{k}</dt>
            <dd className="min-w-0 text-right text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="text-xs uppercase tracking-wider text-ink-muted">Talentos</p>
        <p className="text-sm text-ink">{talents.length > 0 ? talents.join(', ') : 'Nenhum talento'}</p>
      </div>
      <p className="text-xs text-ink-muted">Casa: definida apenas pela seleção na história.</p>
    </div>
  );
}
