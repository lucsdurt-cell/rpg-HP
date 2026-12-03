/** Regras da seleção de talentos (sem efeitos mecânicos: etapas 3, 11 e 13). */
import { findTalent, RARITY_COST, RARITY_WEIGHT, TALENTS, type Rarity } from '@/data/creation/talents';
import type { CampaignRules, CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { issue, type CreationIssue } from './issues';
import type { Rng } from './rng';

type DraftTalents = CharacterCreationDraft['talents'];
const EXCEPTIONAL: readonly Rarity[] = ['very-rare', 'legendary'];

export function talentPointsSpent(talents: DraftTalents): number {
  const picks = talents.picks.reduce((s, p) => s + RARITY_COST[findTalent(p.definitionId)?.rarity ?? 'common'], 0);
  return picks + talents.custom.reduce((s, c) => s + RARITY_COST[c.rarity], 0);
}

export const talentCount = (t: DraftTalents) => t.picks.length + t.custom.length;

export function togglePick(talents: DraftTalents, definitionId: string): DraftTalents {
  const has = talents.picks.some((p) => p.definitionId === definitionId);
  return {
    ...talents,
    picks: has ? talents.picks.filter((p) => p.definitionId !== definitionId) : [...talents.picks, { definitionId, latent: false }],
  };
}

export function checkTalents(talents: DraftTalents, rules: CampaignRules): CreationIssue[] {
  const out: CreationIssue[] = [];
  const ts = rules.talentSelection;
  const seen = new Set<string>();
  for (const pick of talents.picks) {
    const def = findTalent(pick.definitionId);
    if (!def) {
      out.push(issue('error', 'talentos', 'talent-unknown', `Talento inexistente no catálogo: ${pick.definitionId}.`));
      continue;
    }
    if (seen.has(def.id)) out.push(issue('error', 'talentos', 'talent-duplicate', `Talento duplicado: ${def.name}.`));
    seen.add(def.id);
    for (const other of def.incompatibleWith)
      if (talents.picks.some((p) => p.definitionId === other))
        out.push(issue('error', 'talentos', 'talent-incompatible', `${def.name} é incompatível com ${findTalent(other)?.name ?? other}.`));
    for (const req of def.prerequisites)
      if (!talents.picks.some((p) => p.definitionId === req))
        out.push(issue('error', 'talentos', 'talent-prerequisite', `${def.name} exige ${findTalent(req)?.name ?? req}.`));
    if (!ts.allowRare && def.rarity !== 'common' && def.rarity !== 'uncommon')
      out.push(issue('error', 'talentos', 'talent-rare-disabled', `As regras não permitem talentos raros (${def.name}).`));
    if (pick.latent && !ts.allowLatent)
      out.push(issue('error', 'talentos', 'talent-latent-disabled', 'As regras não permitem talentos latentes.'));
  }
  const customNames = new Set<string>();
  for (const c of talents.custom) {
    const key = c.name.trim().toLocaleLowerCase('pt-BR');
    if (customNames.has(key)) out.push(issue('error', 'talentos', 'talent-duplicate', `Talento personalizado duplicado: ${c.name}.`));
    customNames.add(key);
  }
  if (talents.custom.length > 0 && (rules.customTalents === 'disabled' || !ts.allowCustom))
    out.push(issue('error', 'talentos', 'talent-custom-disabled', 'Talentos personalizados estão desativados nas regras desta campanha.'));
  if (talents.custom.length > 0)
    out.push(issue('future', 'talentos', 'talent-custom-pending', 'Efeitos de talentos personalizados ficam pendentes de validação pelas regras (nunca executam código).'));

  const count = talentCount(talents);
  if (count > ts.max) out.push(issue('error', 'talentos', 'talent-max', `Máximo de ${ts.max} talentos nesta campanha (selecionados: ${count}).`));
  if (count < ts.min) out.push(issue('error', 'talentos', 'talent-min', `Mínimo de ${ts.min} talentos nesta campanha.`));
  if (count === 0 && !ts.allowNone) out.push(issue('error', 'talentos', 'talent-none', 'As regras exigem ao menos um talento.'));
  if (ts.system === 'balanced') {
    const spent = talentPointsSpent(talents);
    if (spent > ts.budget) out.push(issue('error', 'talentos', 'talent-budget', `Orçamento de talentos excedido: ${spent} de ${ts.budget} pontos.`));
  }
  const exceptional = talents.picks.filter((p) => EXCEPTIONAL.includes(findTalent(p.definitionId)?.rarity ?? 'common')).length;
  if (exceptional >= 2) {
    out.push(ts.allowExceptionalCombos
      ? issue('unusual', 'talentos', 'talent-exceptional-combo', 'Combinação excepcional de talentos muito raros (permitida pelas regras).')
      : issue('error', 'talentos', 'talent-exceptional-combo', 'As regras não permitem combinar dois ou mais talentos muito raros ou lendários.'));
  }
  if (count > 0) out.push(issue('future', 'talentos', 'talent-effects-pending', 'Talentos existem desde já, mas sem domínio; efeitos mecânicos chegam nas etapas indicadas.'));
  return out;
}

/** Estado inicial de um talento: latente = existe, mas não é conhecido nem manifestado. Nunca dominado. */
export const initialTalentState = (latent: boolean) =>
  latent ? ({ known: false, manifestation: 'latent' } as const) : ({ known: true, manifestation: 'manifested' } as const);

/** Sorteio ponderado por raridade, respeitando regras e orçamento. */
export function randomTalentPicks(rng: Rng, rules: CampaignRules): DraftTalents['picks'] {
  const ts = rules.talentSelection;
  const pool = TALENTS.filter((t) => ts.allowRare || t.rarity === 'common' || t.rarity === 'uncommon');
  const target = Math.min(ts.max, Math.max(ts.min, rng.int(0, Math.min(2, ts.max))));
  const picks: DraftTalents['picks'] = [];
  let budget = ts.system === 'balanced' ? ts.budget : Number.POSITIVE_INFINITY;
  let exceptional = 0;
  for (let attempt = 0; attempt < 40 && picks.length < target; attempt += 1) {
    const total = pool.reduce((s, t) => s + RARITY_WEIGHT[t.rarity], 0);
    let roll = rng.next() * total;
    const def = pool.find((t) => (roll -= RARITY_WEIGHT[t.rarity]) < 0) ?? pool[0];
    if (!def || picks.some((p) => p.definitionId === def.id)) continue;
    if (def.incompatibleWith.some((i) => picks.some((p) => p.definitionId === i))) continue;
    if (def.prerequisites.length > 0) continue;
    const isExc = EXCEPTIONAL.includes(def.rarity);
    if (isExc && exceptional >= 1 && !ts.allowExceptionalCombos) continue;
    if (RARITY_COST[def.rarity] > budget) continue;
    budget -= RARITY_COST[def.rarity];
    if (isExc) exceptional += 1;
    picks.push({ definitionId: def.id, latent: ts.allowLatent && rng.chance(0.25) });
  }
  return picks;
}
