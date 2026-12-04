/**
 * Cenário de aceitação da etapa 7.2 — "Nico Fieldcamp" (apenas teste; nunca dado de campanha real).
 * 11 anos em 1991, nascido no Brasil, nascido-trouxa, família humilde e unida, todos os atributos em
 * 1, potencial ilimitado sem crescimento exponencial, metamorfomago e legilimente natural (latentes),
 * sem conhecimento de magia, casa indefinida (o Chapéu decide).
 */
import { applyPreset, createDefaultDraft, socioeconomicDefaults } from '@/engine/creation/defaults';
import { buildCampaign } from '@/engine/creation/buildCampaign';
import { startNarrative } from '@/engine/narrative/turn';
import type { CampaignRecord } from '@/services/validation/creationSchemas';

export function nico(scenarioId: 'arriving-castle' | 'hogwarts-express' = 'arriving-castle', seed = 'NICO-72'): CampaignRecord {
  const d0 = applyPreset(createDefaultDraft(seed), 'zero-to-unlimited');
  const d = {
    ...d0,
    identity: { ...d0.identity, firstName: 'Nico', lastName: 'Fieldcamp', nationalityId: 'br', birthCountryId: 'br', primaryLanguage: 'Português', nameCultureId: 'lusophone' },
    origin: { ...d0.origin, ancestry: 'muggle-born' as const, climate: 'united' as const, socioeconomic: socioeconomicDefaults('humble') },
    talents: { ...d0.talents, picks: [{ definitionId: 'metamorphmagus', latent: true }, { definitionId: 'natural-legilimens', latent: true }] },
    knowledge: { ...d0.knowledge, level: 'none' as const },
    context: { ...d0.context, startDate: { year: 1991, month: 9, day: 1 }, scenarioId, housePreference: 'sorting-hat' as const, directHouse: null },
  };
  const r = buildCampaign(d, { now: new Date('2026-12-04T12:00:00Z') });
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const c = r.campaign;
  return { ...c, state: { ...c.state, narrative: startNarrative(c, 1) } };
}
