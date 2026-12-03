/**
 * Inicia a campanha: valida, normaliza textos, gera IDs, cria protagonista,
 * familiares, vínculos, talentos e contexto inicial. Resultado validado pelo schema.
 * Nunca usa dados demonstrativos.
 */
import { SCENARIO_INFO } from '@/data/creation/options';
import { talentMechanics } from '@/data/rules/talentEffects';
import { createProtagonistMechanics } from '@/engine/mechanics/factory';
import { createCampaignTime } from '@/engine/time/campaignTime';
import { RARITY_COST, TALENTS } from '@/data/creation/talents';
import {
  CAMPAIGN_SCHEMA_VERSION,
  campaignSchema,
  RULES_VERSION,
  type CampaignRecord,
  type CharacterCreationDraft,
  type CharacterTalent,
  type ProtagonistRecord,
} from '@/services/validation/creationSchemas';
import { generateFamily, buildRelationships } from './family';
import { issue, type CreationIssue } from './issues';
import { newId, sectionRng } from './rng';
import { initialTalentState } from './talents';
import { hasBlockingErrors, validateDraft } from './validation';

type Draft = CharacterCreationDraft;

/** Remove caracteres de controle, apara e colapsa espaços. Textos são dados, nunca HTML/JS. */
export function normalizeText(value: string): string {
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '')
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .normalize('NFC');
}

export function normalizeDeep<T>(value: T): T {
  if (typeof value === 'string') return normalizeText(value) as T;
  if (Array.isArray(value)) return value.map((v: unknown) => normalizeDeep(v)) as T;
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalizeDeep(v)])) as T;
  return value;
}

export interface BuildOptions {
  now?: Date;
  idFn?: (prefix: string) => string;
}
export type BuildResult = { ok: true; campaign: CampaignRecord; issues: CreationIssue[] } | { ok: false; issues: CreationIssue[] };

/** Talentos ocultos: sorteados pela semente, sempre latentes e desconhecidos. */
/** Situação dos efeitos mecânicos de um talento do catálogo (dados estruturados da etapa 3). */
export const talentEffectsStatus = (definitionId: string): 'structured' | 'future-stage' =>
  talentMechanics(definitionId)?.status === 'structured' ? 'structured' : 'future-stage';

function hiddenTalents(d: Draft): string[] {
  if (d.talents.hiddenRandomCount === 0) return [];
  const rng = sectionRng(d.seed, 'hidden-talents');
  const taken = new Set(d.talents.picks.map((p) => p.definitionId));
  const pool = TALENTS.filter((t) => !taken.has(t.id) && (d.campaign.rules.talentSelection.allowRare || RARITY_COST[t.rarity] <= 2));
  return rng.shuffle(pool).slice(0, d.talents.hiddenRandomCount).map((t) => t.id);
}

export function buildCampaign(input: Draft, opts: BuildOptions = {}): BuildResult {
  const now = opts.now ?? new Date();
  const idFn = opts.idFn ?? newId;
  const d = normalizeDeep(input);
  const issues = validateDraft(d);
  if (hasBlockingErrors(issues)) return { ok: false, issues };

  const start = d.context.startDate;
  const protagonistId = idFn('char');
  const members =
    d.origin.members.length > 0 || d.origin.familySetup !== 'generated' ? d.origin.members : generateFamily(d);

  const talents: CharacterTalent[] = [
    ...d.talents.picks.map((p) => ({
      instanceId: idFn('tal'), definitionId: p.definitionId, source: 'catalog' as const, exists: true as const,
      ...initialTalentState(p.latent), mastery: 'none' as const, effectsStatus: talentEffectsStatus(p.definitionId),
      history: [{ date: start, event: p.latent ? 'Existe, ainda não descoberto' : 'Conhecido no início da campanha' }],
    })),
    ...d.talents.custom.map((c) => ({
      instanceId: idFn('tal'), definitionId: c.id, source: 'custom' as const, exists: true as const,
      ...initialTalentState(false), mastery: 'none' as const, effectsStatus: 'pending-validation' as const,
      history: [{ date: start, event: 'Talento personalizado registrado' }],
    })),
    ...hiddenTalents(d).map((definitionId) => ({
      instanceId: idFn('tal'), definitionId, source: 'hidden-random' as const, exists: true as const,
      ...initialTalentState(true), mastery: 'none' as const, effectsStatus: talentEffectsStatus(definitionId), history: [],
    })),
  ];

  const { members: _omit, ...originWithoutMembers } = d.origin;
  void _omit;
  const protagonist: ProtagonistRecord = {
    id: protagonistId,
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    kind: 'protagonist',
    identity: d.identity,
    birthDate: d.context.birthDate,
    appearance: { original: d.appearance.features, current: d.appearance.features, temporaryChanges: [], permanentChanges: [] },
    portrait: d.appearance.portrait,
    origin: originWithoutMembers,
    personality: d.personality,
    motivations: { ids: d.context.motivations, custom: d.context.customMotivation, initialGoals: d.context.initialGoals },
    talents,
    customTalentDefinitions: d.talents.custom,
    affinities: d.affinities,
    potential: d.potential,
    attributes: d.attributes.values,
    knowledge: d.knowledge,
    education: {
      schoolId: d.context.schoolId,
      customSchool: d.context.customSchool,
      housePreference: d.context.housePreference,
      desiredHouse: d.context.housePreference === 'direct-choice' ? d.context.directHouse
        : (['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'] as const).find((h) => h === d.context.housePreference) ?? null,
      assignedHouse: null,
    },
    wand: d.context.wand,
    patronus: { ...d.context.patronus, canCast: false },
    animagus: { ...d.context.animagus, canTransform: false },
    companionPreference: d.context.companion,
    learnedSpells: [],
    masteredSpecializations: [],
  };

  const iso = now.toISOString();
  const candidate: CampaignRecord = {
    id: idFn('camp'),
    schemaVersion: CAMPAIGN_SCHEMA_VERSION,
    rulesVersion: RULES_VERSION,
    generatorVersion: d.generatorVersion,
    name: d.campaign.name || `Campanha de ${d.identity.firstName}`.slice(0, 80),
    createdAt: iso,
    updatedAt: iso,
    seed: d.seed,
    status: 'initialized',
    protagonistId,
    settings: {
      modeId: d.campaign.modeId, modeModified: d.campaign.modeModified, eraId: d.campaign.eraId,
      customEraLabel: d.campaign.customEraLabel, rules: { ...d.campaign.rules, exponentialGrowth: false }, narrative: d.campaign.narrative,
    },
    world: { startDate: start, currentDate: start },
    state: {
      protagonist,
      family: members,
      relationships: buildRelationships(protagonistId, members),
      mechanics: createProtagonistMechanics(protagonist, d.campaign.rules, d.seed, start),
      time: createCampaignTime(protagonist, start),
    },
    initialContext: {
      scenarioId: d.context.scenarioId,
      locationLabel: (d.context.scenarioId === 'custom' && d.context.customLocation) || SCENARIO_INFO[d.context.scenarioId].label,
      startDate: start,
      eraId: d.campaign.eraId,
      knowledgeLevel: d.knowledge.level,
      familyClimate: d.origin.climate,
      notes: [],
    },
    initialSnapshot: JSON.stringify(d),
  };
  const parsed = campaignSchema.safeParse(candidate);
  if (!parsed.success)
    return { ok: false, issues: [...issues, issue('error', 'revisao', 'campaign-invalid', `Falha ao montar a campanha: ${parsed.error.issues[0]?.message ?? 'erro desconhecido'}.`)] };
  return { ok: true, campaign: parsed.data, issues };
}
