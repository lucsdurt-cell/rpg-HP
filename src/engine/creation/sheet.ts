/**
 * Modelo da ficha de personagem (somente texto), gerado a partir do rascunho ou
 * da campanha. A interface apenas exibe; nenhuma regra é calculada nos componentes.
 */
import { findArchetype } from '@/data/creation/archetypes';
import { findEra } from '@/data/creation/eras';
import { findNationality } from '@/data/creation/nationalities';
import * as O from '@/data/creation/options';
import { findTalent } from '@/data/creation/talents';
import type { CampaignRecord, CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { AFFINITY_AREA_IDS, ATTRIBUTE_IDS, TRAIT_IDS, type CreationStepId } from '@/types/creationEnums';
import { attributeTotal } from './attributes';
import { ageAt, compareDates, describeSchoolStatus, schoolStatusAt } from './dates';
import { knutsToMoneyText } from './money';

export interface SheetSection {
  id: string;
  title: string;
  step: CreationStepId;
  rows: Array<[label: string, value: string]>;
}

const dash = (v: string | null | undefined) => (v && v.trim() ? v : '—');
const list = (items: readonly string[]) => (items.length ? items.join(', ') : '—');
const dateText = (d: { day: number; month: number; year: number }) =>
  `${String(d.day).padStart(2, '0')}/${String(d.month).padStart(2, '0')}/${d.year}`;

/** Ficha a partir do rascunho (seção de revisão). */
export function sheetFromDraft(d: CharacterCreationDraft): SheetSection[] {
  const f = d.appearance.features;
  const { birthDate, startDate } = d.context;
  const validDates = compareDates(birthDate, startDate) <= 0;
  const age = validDates ? ageAt(birthDate, startDate) : null;
  const era = findEra(d.campaign.eraId);
  const socio = d.origin.socioeconomic;
  const talents = [
    ...d.talents.picks.map((p) => `${findTalent(p.definitionId)?.name ?? p.definitionId}${p.latent ? ' (latente)' : ''}`),
    ...d.talents.custom.map((c) => `${c.name} (personalizado)`),
  ];
  const affinities = AFFINITY_AREA_IDS.filter((a) => d.affinities.areas[a] !== 0).map(
    (a) => `${O.AFFINITY_AREA_INFO[a].label}: ${O.AFFINITY_LEVEL_LABEL[String(d.affinities.areas[a])]}`,
  );
  const r = d.campaign.rules;
  return [
    { id: 'identity', title: 'Identidade', step: 'identidade', rows: [
      ['Nome completo', dash([d.identity.firstName, d.identity.lastName].filter(Boolean).join(' '))],
      ['Apelido', dash(d.identity.nickname)],
      ['Gênero', d.identity.gender === 'other' ? dash(d.identity.customGender) : O.GENDER_INFO[d.identity.gender].label],
      ['Pronomes', d.identity.pronouns === 'custom' ? dash(d.identity.customPronouns) : O.PRONOUN_INFO[d.identity.pronouns].label],
      ['Idade', age === null ? 'Datas inválidas' : `${age} ${age === 1 ? 'ano' : 'anos'}`],
      ['Nascimento', dateText(birthDate)],
      ['Nacionalidade', findNationality(d.identity.nationalityId)?.label ?? '—'],
      ['Local de nascimento', [d.identity.birthCity, findNationality(d.identity.birthCountryId)?.label].filter(Boolean).join(', ') || '—'],
      ['Idiomas', list([d.identity.primaryLanguage, ...d.identity.additionalLanguages].filter((s) => s.trim()))],
    ] },
    { id: 'appearance', title: 'Aparência', step: 'aparencia', rows: [
      ['Olhos', `${O.EYE_COLOR_INFO[f.eyeColor].label}${f.heterochromia ? ` e ${O.EYE_COLOR_INFO[f.secondEyeColor].label.toLowerCase()} (heterocromia)` : ''}, ${O.EYE_SHAPE_INFO[f.eyeShape].label.toLowerCase()}`],
      ['Cabelo', `${O.HAIR_COLOR_INFO[f.hairColor].label}, ${O.HAIR_LENGTH_INFO[f.hairLength].label.toLowerCase()}, ${O.HAIR_TEXTURE_INFO[f.hairTexture].label.toLowerCase()}`],
      ['Pele', O.SKIN_TONE_INFO[f.skinTone].label],
      ['Rosto e corpo', `${O.FACE_SHAPE_INFO[f.faceShape].label}, constituição ${O.BUILD_INFO[f.build].label.toLowerCase()}${f.heightCm ? `, ${f.heightCm} cm` : ''}`],
      ['Marcas', list([f.freckles ? 'Sardas' : '', f.birthmarks, f.scars, f.unusualFeatures].filter(Boolean))],
    ] },
    { id: 'origin', title: 'Origem e família', step: 'origem', rows: [
      ['Ascendência', O.ANCESTRY_INFO[d.origin.ancestry].label],
      ['Condições', list(d.origin.conditions.map((c) => O.FAMILY_CONDITION_INFO[c].label))],
      ['Situação familiar', d.origin.climate === 'custom' ? dash(d.origin.customClimate) : O.FAMILY_CLIMATE_INFO[d.origin.climate].label],
      ['Família', d.origin.members.length
        ? d.origin.members.map((m) => `${m.firstName || 'sem nome'} (${O.KINSHIP_INFO[m.kinship].label.toLowerCase()})`).join(', ')
        : d.origin.familySetup === 'generated' ? 'Será gerada ao iniciar' : '—'],
      ['Condição econômica', socio.level === 'custom' ? dash(socio.customLabel) : O.SOCIOECONOMIC_INFO[socio.level].label],
      ['Dinheiro pessoal', knutsToMoneyText(socio.personalMoneyKnuts)],
    ] },
    { id: 'personality', title: 'Personalidade', step: 'personalidade', rows: [
      ['Arquétipo', findArchetype(d.personality.archetypeId)?.label ?? '—'],
      ['Traços marcantes', list(TRAIT_IDS.filter((t) => d.personality.traits[t] >= 70).map((t) => O.TRAIT_INFO[t].label))],
      ['Valores', list([...d.personality.values.map((v) => O.VALUE_INFO[v].label), ...d.personality.customValues.filter(Boolean)])],
      ['Medos', list([...d.personality.fears.map((v) => O.FEAR_INFO[v].label), d.personality.customFear].filter(Boolean))],
    ] },
    { id: 'talents', title: 'Talentos e afinidades', step: 'talentos', rows: [
      ['Talentos', talents.length ? talents.join(', ') : 'Nenhum talento'],
      ['Talentos ocultos', d.talents.hiddenRandomCount ? `${d.talents.hiddenRandomCount} (desconhecidos)` : 'Nenhum'],
      ['Afinidade geral', O.AFFINITY_LEVEL_LABEL[String(d.affinities.general)] ?? '—'],
      ['Afinidades específicas', list(affinities)],
    ] },
    { id: 'potential', title: 'Potencial e atributos', step: 'potencial', rows: [
      ['Potencial', O.POTENTIAL_INFO[d.potential.tier].label],
      ['Crescimento exponencial', 'Desativado'],
      ['Método', O.ATTRIBUTE_METHOD_INFO[d.attributes.method].label],
      ...ATTRIBUTE_IDS.map((id): [string, string] => [O.ATTRIBUTE_INFO[id].label, String(d.attributes.values[id])]),
      ['Total', String(attributeTotal(d.attributes.values))],
      ['Conhecimento', O.KNOWLEDGE_LEVEL_INFO[d.knowledge.level].label],
    ] },
    { id: 'context', title: 'Contexto inicial', step: 'contexto', rows: [
      ['Data inicial', dateText(startDate)],
      ['Situação escolar', validDates ? describeSchoolStatus(schoolStatusAt(birthDate, startDate)) : '—'],
      ['Instituição', d.context.schoolId === 'custom' ? dash(d.context.customSchool) : O.SCHOOL_INFO[d.context.schoolId].label],
      ['Casa', `${O.HOUSE_PREFERENCE_INFO[d.context.housePreference].label} · atribuída: ainda não`],
      ['Cenário', d.context.scenarioId === 'custom' ? dash(d.context.customLocation) : O.SCENARIO_INFO[d.context.scenarioId].label],
      ['Ambições', list([...d.context.motivations.map((m) => O.MOTIVATION_INFO[m].label), d.context.customMotivation].filter(Boolean))],
      ['Varinha', O.WAND_STATUS_INFO[d.context.wand.status].label],
      ['Patrono', O.PATRONUS_STATUS_INFO[d.context.patronus.status].label],
      ['Animagia', O.ANIMAGUS_STATUS_INFO[d.context.animagus.status].label],
      ['Companheiro', O.COMPANION_STATUS_INFO[d.context.companion.status].label],
    ] },
    { id: 'campaign', title: 'Campanha e regras', step: 'campanha', rows: [
      ['Modo', `${O.MODE_INFO[d.campaign.modeId].label}${d.campaign.modeModified ? ' (modificado)' : ''}`],
      ['Época', d.campaign.eraId === 'custom' ? dash(d.campaign.customEraLabel) : era ? `${era.label} (${era.period})` : '—'],
      ['Dificuldade', O.DIFFICULTY_INFO[r.difficulty].label],
      ['Alterações históricas', O.HISTORY_CHANGE_INFO[r.historyChanges].label],
      ['Envelhecimento', O.AGING_INFO[r.aging].label],
      ['Mortalidade', O.MORTALITY_INFO[r.mortality].label],
      ['Regras especiais', list([
        r.allowFantasticAppearance ? 'Aparência fantástica' : '', r.allowUnusualOrigins ? 'Origens incomuns' : '',
        r.allowCustomAttributes ? 'Atributos livres' : '', r.customTalents === 'allowed' ? 'Talentos personalizados' : '',
        r.persistentInjuries ? 'Ferimentos persistentes' : '', r.limitedResources ? 'Recursos limitados' : '',
      ].filter(Boolean))],
      ['Narrativa', `${O.NARRATIVE_STYLE_INFO[d.campaign.narrative.style].label}, ${O.NARRATIVE_DETAIL_INFO[d.campaign.narrative.detail].label.toLowerCase()}, ${O.PERSPECTIVE_INFO[d.campaign.narrative.perspective].label.toLowerCase()}`],
      ['Semente', d.seed],
    ] },
  ];
}

/**
 * Ficha a partir da campanha persistida: usa o snapshot inicial para os campos de
 * criação e o estado atual para o que pode mudar (família, data, casa, talentos).
 */
export function sheetFromCampaign(c: CampaignRecord): SheetSection[] {
  const p = c.state.protagonist;
  const draftLike: CharacterCreationDraft = {
    ...(JSON.parse(c.initialSnapshot) as CharacterCreationDraft),
  };
  const base = sheetFromDraft({
    ...draftLike,
    identity: p.identity,
    appearance: { features: p.appearance.current, portrait: p.portrait },
    origin: { ...p.origin, members: c.state.family },
    personality: p.personality,
    attributes: { method: draftLike.attributes.method, values: p.attributes },
    context: { ...draftLike.context, birthDate: p.birthDate, startDate: c.world.currentDate },
  });
  // Talentos ocultos nunca aparecem por nome; apenas os conhecidos.
  const known = p.talents.filter((t) => t.known);
  return base.map((s) => {
    if (s.id === 'talents')
      return { ...s, rows: s.rows.map(([k, v]): [string, string] =>
        k === 'Talentos' ? [k, known.length ? known.map((t) => findTalent(t.definitionId)?.name ?? p.customTalentDefinitions.find((x) => x.id === t.definitionId)?.name ?? t.definitionId).join(', ') : 'Nenhum talento conhecido']
          : k === 'Talentos ocultos' ? [k, 'Desconhecidos'] : [k, v]) };
    if (s.id === 'context')
      return { ...s, rows: s.rows.map(([k, v]): [string, string] => (k === 'Data inicial' ? ['Data atual', v] : k === 'Casa' ? [k, p.education.assignedHouse ? v : `${v.split(' · ')[0]} · atribuída: ainda não`] : [k, v])) };
    return s;
  });
}
