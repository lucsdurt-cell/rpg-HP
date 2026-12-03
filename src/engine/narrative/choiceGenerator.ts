/**
 * ChoiceGenerator (etapa 6, §19–§32). Puro e determinístico.
 *
 * - Diversidade real: no máximo uma escolha por abordagem na primeira passada; nunca completa a
 *   lista com redundâncias só para atingir a quantidade (menos opções é válido).
 * - Escolhas estúpidas, absurdas, humorísticas e passivas convivem com as racionais; nenhuma é
 *   marcada como "correta" e a ordem não é hierarquia moral (§30).
 * - "Mostrar outras opções" incrementa o lote: muda a seleção/ordem, nunca o estado do mundo.
 * - A ordenação usa variação por hash (apresentação) e NUNCA consome a aleatoriedade mecânica.
 */
import { findAction } from '@/data/narrative/actionCatalog';
import { UNIVERSAL_SEEDS, type ChoiceSeed } from '@/data/narrative/places';
import { ChoiceCountRules } from '@/data/rules/narrativeRules';
import type { Approach, NarrativePrefs, ScenePerson, SceneChoice } from '@/services/validation/narrativeSchemas';
import { shuffled, unitFrom } from './text';

export interface ChoiceContext {
  sceneId: string;
  sceneNumber: number;
  batch: number;
  present: ScenePerson[];
  /** Sementes específicas da cena (abertura + lugar), em ordem de relevância. */
  seeds: ChoiceSeed[];
  prefs: NarrativePrefs;
  /** Textos de escolhas já usadas na cena (evita repetir a mesma sugestão). */
  usedTexts: string[];
  /** Textos do lote anterior (evitados em "mostrar outras opções" quando houver alternativas). */
  previousTexts: string[];
}

const HUMOR_LIMIT: Record<NarrativePrefs['humor'], number> = { rare: 1, occasional: 1, balanced: 2, frequent: 3, adaptive: 2 };
const APPROACH_ORDER: Approach[] = ['direct', 'talk', 'investigate', 'observe', 'help', 'negotiate', 'study', 'rest', 'joke', 'provoke', 'deceive', 'challenge', 'experiment', 'absurd', 'avoid', 'leave', 'flee', 'wait', 'nothing', 'ignore', 'change-subject', 'impulsive'];

export function targetCount(prefs: NarrativePrefs): number {
  return prefs.choiceMode === 'custom' ? prefs.choiceCount : ChoiceCountRules[prefs.choiceMode];
}

function resolveTarget(seed: ChoiceSeed, present: ScenePerson[]): string[] | null {
  if (!seed.target) return [];
  if (seed.target === 'any') return present[0] ? [present[0].id] : null;
  if (seed.target === 'family') {
    const f = present.find((p) => p.source === 'family');
    return f ? [f.id] : null;
  }
  const g = present.find((p) => p.id.endsWith(`:${seed.target}`));
  return g ? [g.id] : null;
}

const isHumor = (s: ChoiceSeed) => s.tags.includes('humorous') || s.approach === 'joke';
const isUnusual = (s: ChoiceSeed) => s.approach === 'absurd' || s.tags.includes('unusual');

export function generateChoices(ctx: ChoiceContext): SceneChoice[] {
  const want = targetCount(ctx.prefs);
  const hasPeople = ctx.present.length > 0;
  const used = new Set(ctx.usedTexts);
  const prev = new Set(ctx.previousTexts);
  // Candidatos: específicos da cena primeiro, depois universais; sem duplicar textos.
  const seen = new Set<string>();
  const pool: { seed: ChoiceSeed; specific: boolean; targets: string[] }[] = [];
  const add = (seed: ChoiceSeed, specific: boolean) => {
    if (seen.has(seed.text) || used.has(seed.text)) return;
    if (seed.needsPeople && !hasPeople) return;
    if (!findAction(seed.actionId)) return;
    const targets = resolveTarget(seed, ctx.present);
    if (targets === null) return;
    seen.add(seed.text);
    pool.push({ seed, specific, targets });
  };
  ctx.seeds.forEach((s) => add(s, true));
  UNIVERSAL_SEEDS.forEach((s) => add(s, false));

  // Lotes seguintes: prioriza o que não apareceu no lote anterior.
  const key = `${ctx.sceneId}:${ctx.batch}`;
  const ordered = ctx.batch === 0 ? pool : [...shuffled(pool.filter((p) => !prev.has(p.seed.text)), key), ...shuffled(pool.filter((p) => prev.has(p.seed.text)), `${key}:b`)];

  const humorLimit = ctx.prefs.humor === 'rare' && unitFrom(`${key}:humor`) < 0.5 ? 0 : HUMOR_LIMIT[ctx.prefs.humor];
  const unusualLimit = ctx.prefs.variety === 'conventional' ? 0 : ctx.prefs.variety === 'very-wide' ? 4 : ctx.prefs.variety === 'creative' ? 3 : 2;
  let humor = 0;
  let unusual = 0;
  const picked: typeof pool = [];
  const approaches = new Set<Approach>();
  const accept = (c: (typeof pool)[number], allowRepeatApproach: boolean) => {
    if (picked.length >= want || picked.includes(c)) return;
    if (!allowRepeatApproach && approaches.has(c.seed.approach)) return;
    // Humor e absurdos respeitam a preferência — exceto quando são o ponto da própria cena.
    if (isHumor(c.seed) && !c.specific && humor >= humorLimit) return;
    if (isUnusual(c.seed) && !c.specific && unusual >= unusualLimit) return;
    picked.push(c);
    approaches.add(c.seed.approach);
    if (isHumor(c.seed)) humor++;
    if (isUnusual(c.seed)) unusual++;
  };
  // 1ª passada: uma escolha por abordagem (diversidade real).
  ordered.forEach((c) => accept(c, false));
  // 2ª passada: só escolhas específicas da cena com abordagem repetida, ainda diferentes no conteúdo.
  if (picked.length < want) ordered.filter((c) => c.specific).forEach((c) => accept(c, true));

  // Garante ao menos uma opção passiva quando existir (não agir também é decisão, §27).
  if (!picked.some((c) => ['wait', 'nothing', 'ignore'].includes(c.seed.approach))) {
    const passive = ordered.find((c) => ['wait', 'nothing', 'ignore'].includes(c.seed.approach) && !picked.includes(c));
    if (passive) {
      if (picked.length >= want) picked.pop();
      picked.push(passive);
    }
  }

  let list = picked;
  if (ctx.prefs.ordering === 'varied') list = shuffled(picked, `${key}:order`);
  else if (ctx.prefs.ordering === 'by-approach') list = [...picked].sort((a, b) => APPROACH_ORDER.indexOf(a.seed.approach) - APPROACH_ORDER.indexOf(b.seed.approach));

  return list.map((c, i) => {
    const def = findAction(c.seed.actionId);
    const minutes = c.seed.minutes ?? def?.minutes ?? null;
    const limitation = def?.resolution === 'unsupported' && def.futureStage ? `A parte mecânica depende da etapa ${def.futureStage}; a tentativa é narrada.` : '';
    return {
      id: `ch-${ctx.sceneNumber}-${ctx.batch}-${i}`,
      text: c.seed.text,
      approach: c.seed.approach,
      tags: c.seed.tags.slice(0, 4),
      actionId: c.seed.actionId,
      targetIds: c.targets,
      quote: c.seed.quote ?? '',
      knownRisk: c.seed.risk ?? 'unknown',
      riskNote: c.seed.riskNote ?? '',
      limitation,
      estimatedMinutes: minutes === null || minutes === 0 ? null : minutes,
      available: true,
      unavailableReason: '',
    };
  });
}
