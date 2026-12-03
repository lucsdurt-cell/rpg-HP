/**
 * Apresentação inicial baseada SOMENTE nos dados da campanha (sem história extensa).
 * A resolução narrativa (mestre, escolhas) chega na etapa 6.
 */
import { findEra } from '@/data/creation/eras';
import { findNationality } from '@/data/creation/nationalities';
import { ANCESTRY_INFO, KINSHIP_INFO, MOTIVATION_INFO, SCHOOL_INFO } from '@/data/creation/options';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { Chapter, NarrativeBlock } from '@/types/domain';
import { ageAt, describeSchoolStatus, schoolStatusAt } from './dates';

export const fullName = (c: CampaignRecord) => {
  const i = c.state.protagonist.identity;
  return [i.firstName, i.lastName].filter(Boolean).join(' ');
};

export function buildIntroChapter(c: CampaignRecord): Chapter {
  const p = c.state.protagonist;
  const age = ageAt(p.birthDate, c.world.currentDate);
  const nationality = findNationality(p.identity.nationalityId)?.label;
  const era = findEra(c.settings.eraId);
  const school = describeSchoolStatus(schoolStatusAt(p.birthDate, c.world.currentDate));
  const family = c.state.family.filter((m) => m.lifeStatus === 'alive');
  const motivations = p.motivations.ids.map((m) => MOTIVATION_INFO[m].label);
  const blocks: NarrativeBlock[] = [
    { id: 'intro-1', type: 'paragraph', text: 'Uma nova história está prestes a começar…' },
    {
      id: 'intro-2', type: 'paragraph',
      text: `${fullName(c)} tem ${age} ${age === 1 ? 'ano' : 'anos'}${nationality ? `, nacionalidade ${nationality}` : ''}. Origem: ${ANCESTRY_INFO[p.origin.ancestry].label.toLowerCase()}. ${school}.`,
    },
  ];
  if (family.length > 0)
    blocks.push({
      id: 'intro-3', type: 'paragraph',
      text: `Família: ${family.map((m) => `${m.firstName || 'sem nome'} (${KINSHIP_INFO[m.kinship].label.toLowerCase()})`).join(', ')}.`,
    });
  blocks.push({
    id: 'intro-4', type: 'paragraph',
    text: motivations.length > 0 ? `Ambições declaradas: ${motivations.join('; ')}.` : 'Nenhuma ambição declarada: a história revelará o caminho.',
  });
  blocks.push({
    id: 'intro-5', type: 'event', importance: 'major', title: 'Campanha inicializada',
    text: `Época: ${era?.label ?? '—'}. Instituição: ${SCHOOL_INFO[p.education.schoolId].label}. Casa: ainda não definida. O mestre de RPG, os capítulos e a resolução de escolhas chegam na etapa 6.`,
  });
  return {
    id: `intro-${c.id}`,
    schemaVersion: 1,
    number: 0,
    title: 'Prólogo',
    date: c.world.currentDate,
    location: c.initialContext.locationLabel,
    image: null,
    blocks,
    choices: [],
    allowCustomAction: false,
  };
}
