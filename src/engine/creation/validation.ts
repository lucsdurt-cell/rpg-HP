/** Validação completa do rascunho com classificação para a revisão. */
import { findEra } from '@/data/creation/eras';
import { RULE_APPLIES_AT, STEP_INFO } from '@/data/creation/options';
import { creationDraftSchema, type CharacterCreationDraft } from '@/services/validation/creationSchemas';
import { ATTRIBUTE_IDS, CREATION_STEP_IDS, FANTASTIC_EYE_COLORS, FANTASTIC_HAIR_COLORS, type CreationStepId } from '@/types/creationEnums';
import { attributeBounds, attributeTotal, pointBuySpent } from './attributes';
import { ageAt, compareDates, isValidGameDate, schoolStatusAt } from './dates';
import { checkFamily } from './family';
import { issue, type CreationIssue } from './issues';
import { checkTalents } from './talents';

type Draft = CharacterCreationDraft;

/** Mapeia o caminho de um erro do Zod para a seção do assistente. */
const PATH_STEP: Record<string, CreationStepId> = {
  campaign: 'campanha', identity: 'identidade', appearance: 'aparencia', origin: 'origem', personality: 'personalidade',
  talents: 'talentos', affinities: 'talentos', potential: 'potencial', attributes: 'potencial', knowledge: 'potencial', context: 'contexto',
};

export function validateDraft(d: Draft): CreationIssue[] {
  const out: CreationIssue[] = [];
  const parsed = creationDraftSchema.safeParse(d);
  if (!parsed.success) {
    for (const e of parsed.error.issues.slice(0, 20)) {
      const step = PATH_STEP[String(e.path[0])] ?? 'revisao';
      out.push(issue('error', step, 'schema', `${STEP_INFO[step].label}: valor inválido em "${e.path.join('.')}" (${e.message}).`));
    }
    return out; // demais verificações dependem de estrutura válida
  }
  const { rules } = d.campaign;

  // Identidade
  if (!d.identity.firstName.trim()) out.push(issue('error', 'identidade', 'name-required', 'Informe o nome do personagem.'));

  // Datas e idade
  const { birthDate, startDate } = d.context;
  if (!isValidGameDate(birthDate) || !isValidGameDate(startDate)) out.push(issue('error', 'contexto', 'date-invalid', 'Data inexistente.'));
  else if (compareDates(birthDate, startDate) > 0) out.push(issue('error', 'contexto', 'birth-after-start', 'A data de nascimento é posterior à data inicial da campanha.'));
  else {
    const age = ageAt(birthDate, startDate);
    const school = schoolStatusAt(birthDate, startDate);
    if (age < 1) out.push(issue('unusual', 'contexto', 'age-baby', 'O personagem começa com menos de 1 ano de idade.'));
    if (age > 150 && rules.aging !== 'disabled') out.push(issue('unusual', 'contexto', 'age-very-old', 'Idade inicial excepcionalmente alta.'));
    const sc = d.context.scenarioId;
    const schoolScenario = ['receiving-letter', 'preparing-supplies', 'diagon-alley', 'hogwarts-express', 'arriving-castle'];
    if (schoolScenario.includes(sc) && !(age >= 10 && age <= 12))
      out.push(issue('warning', 'contexto', 'scenario-age', 'O cenário inicial costuma ocorrer por volta dos 11 anos; confira a idade.'));
    if (sc === 'later-school-year' && school.kind !== 'in-school')
      out.push(issue('warning', 'contexto', 'scenario-school', 'Pela idade, o personagem não está em período escolar nessa data.'));
    if ((sc === 'after-graduation' || sc === 'starting-profession') && age < 17)
      out.push(issue('warning', 'contexto', 'scenario-adult', 'Cenário de vida adulta com personagem menor de 17 anos.'));
    const era = findEra(d.campaign.eraId);
    if (era && (startDate.year < era.minYear || startDate.year > era.maxYear))
      out.push(issue('warning', 'campanha', 'era-year', `A data inicial (${startDate.year}) está fora do período da época escolhida (${era.period}).`));
    out.push(...checkFamily(d.origin.members, birthDate));
  }
  if (rules.aging === 'disabled' && d.campaign.modeId !== 'sandbox')
    out.push(issue('error', 'regras', 'aging-disabled', 'Envelhecimento desativado só é permitido no modo sandbox.'));

  // Época
  const era = findEra(d.campaign.eraId);
  if (era && era.contentLevel !== 'base')
    out.push(issue('future', 'campanha', 'era-content', `A época "${era.label}" ainda não possui conteúdo jogável: apenas seleção e armazenamento.`));
  if (d.campaign.eraId === 'custom' && !d.campaign.customEraLabel.trim())
    out.push(issue('warning', 'campanha', 'era-custom-label', 'Dê um nome ao período personalizado.'));

  // Aparência
  const f = d.appearance.features;
  const fantasticUsed = (FANTASTIC_EYE_COLORS as readonly string[]).includes(f.eyeColor)
    || (f.heterochromia && (FANTASTIC_EYE_COLORS as readonly string[]).includes(f.secondEyeColor))
    || (FANTASTIC_HAIR_COLORS as readonly string[]).includes(f.hairColor);
  if (fantasticUsed && !rules.allowFantasticAppearance)
    out.push(issue('error', 'aparencia', 'appearance-fantastic', 'Características fantásticas exigem a regra "aparência fantástica" (ou o modo sandbox).'));
  else if (fantasticUsed || f.heterochromia)
    out.push(issue('unusual', 'aparencia', 'appearance-unusual', 'Aparência incomum. Lembre-se: aparência não concede poderes.'));

  // Origem
  if ((d.origin.ancestry === 'custom' || d.origin.ancestry === 'unknown') && !rules.allowUnusualOrigins)
    out.push(issue('unusual', 'origem', 'origin-unusual', 'Origem desconhecida ou personalizada: será tratada como mistério narrativo.'));
  if (d.origin.familySetup !== 'generated' && d.origin.members.length === 0 && !d.origin.conditions.includes('unknown-family'))
    out.push(issue('warning', 'origem', 'family-empty', 'Nenhum familiar cadastrado.'));

  // Talentos
  out.push(...checkTalents(d.talents, rules));
  if (d.talents.hiddenRandomCount > 0)
    out.push(issue('future', 'talentos', 'talent-hidden', `${d.talents.hiddenRandomCount} talento(s) oculto(s) será(ão) sorteado(s) e só descoberto(s) na história.`));

  // Potencial e atributos
  if (d.potential.tier === 'unlimited' && !rules.allowUnlimitedPotential)
    out.push(issue('error', 'potencial', 'potential-disabled', 'As regras desta campanha não permitem potencial ilimitado.'));
  const { min, max } = attributeBounds(rules);
  for (const id of ATTRIBUTE_IDS) {
    const v = d.attributes.values[id];
    if (v < min || v > max) {
      out.push(issue('error', 'potencial', 'attribute-bounds', `Atributos devem ficar entre ${min} e ${max} nas regras desta campanha.`));
      break;
    }
  }
  if (d.attributes.method === 'point-buy') {
    const spent = pointBuySpent(d.attributes.values, rules);
    if (spent > rules.pointBuyBudget) out.push(issue('error', 'potencial', 'point-buy-budget', `Pontos de atributo excedidos: ${spent} de ${rules.pointBuyBudget}.`));
  }
  const total = attributeTotal(d.attributes.values);
  if (d.potential.tier === 'unlimited' && total === ATTRIBUTE_IDS.length)
    out.push(issue('warning', 'potencial', 'unlimited-absolute', 'Potencial ilimitado com todos os atributos em 1: início muito difícil, cada avanço será conquistado. Permitido.'));
  if (d.potential.tier === 'unlimited')
    out.push(issue('future', 'potencial', 'potential-pending', 'O potencial é registrado agora; as fórmulas de progressão chegam na etapa 3 (sem crescimento exponencial).'));

  // Escola e casa
  if (d.context.housePreference === 'direct-choice') {
    if (!['sandbox', 'custom'].includes(d.campaign.modeId)) out.push(issue('error', 'contexto', 'house-direct', 'Escolha direta de casa só é permitida nos modos sandbox e personalizado.'));
    if (!d.context.directHouse) out.push(issue('error', 'contexto', 'house-direct-missing', 'Selecione a casa desejada.'));
  }
  if (!['hogwarts', 'home-education', 'none', 'custom'].includes(d.context.schoolId))
    out.push(issue('future', 'contexto', 'school-future', 'Esta escola ainda não possui conteúdo jogável (expansão futura). Hogwarts terá conteúdo completo na etapa 10.'));

  // Regras
  if (rules.metaKnowledge === 'character-knows' && !rules.metaKnowledgeOrigin.trim())
    out.push(issue('error', 'regras', 'meta-origin', 'Conhecimento prévio do personagem exige uma origem narrativa registrada.'));
  if (!rules.allowCustomAttributes && rules.attributeMin > rules.attributeMax)
    out.push(issue('error', 'regras', 'rules-bounds', 'O mínimo de atributos não pode ser maior que o máximo.'));
  if (rules.talentSelection.min > rules.talentSelection.max)
    out.push(issue('error', 'regras', 'rules-talent-bounds', 'O mínimo de talentos não pode ser maior que o máximo.'));
  out.push(issue('future', 'regras', 'rules-pending', `As regras avançadas são armazenadas agora e aplicadas nas etapas futuras (ex.: progressão na ${RULE_APPLIES_AT.progression ?? 3}, mortalidade na ${RULE_APPLIES_AT.mortality ?? 19}).`));
  return out;
}

export const hasBlockingErrors = (issues: readonly CreationIssue[]) => issues.some((i) => i.severity === 'error');

export const issuesForStep = (issues: readonly CreationIssue[], step: CreationStepId) => issues.filter((i) => i.step === step);

/** Contagem de erros por seção (para indicar no menu de etapas). */
export function errorCountByStep(issues: readonly CreationIssue[]): Record<CreationStepId, number> {
  const counts = Object.fromEntries(CREATION_STEP_IDS.map((s) => [s, 0])) as Record<CreationStepId, number>;
  for (const i of issues) if (i.severity === 'error') counts[i.step] += 1;
  return counts;
}
