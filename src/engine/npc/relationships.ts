/**
 * Grafo social e relações dinâmicas (etapa 9, blocos 9E/9F, §42–§60). Puro.
 *
 * - Relações são DIRECIONAIS (A→B ≠ B→A) e multidimensionais (14 dimensões 0–100).
 * - Categorias (amigo, rival, inimigo…) são DERIVADAS das dimensões e dos vínculos; nunca gravadas.
 * - Interações têm efeito proporcional, ajustado pela personalidade de quem percebe, com rendimento
 *   decrescente e teto semanal por par (§95: repetir a mesma ação não "farma" amizade).
 * - Sem contato, o afeto esfria devagar; a estabilidade consolidada (bond) protege (§56–§57).
 * - Conflito nasce de acontecimentos, não de discordâncias triviais; reconciliação exige desculpas
 *   reais e tempo (§58–§60).
 */
import { NpcRules } from '@/data/rules/npcRules';
import type { DimensionId, SocialCategoryId } from '@/data/npc/vocabulary';
import type { InteractionKind, SocialEdge, SocialState } from '@/services/validation/socialSchemas';
import type { TraitVector } from './personality';

const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v * 10) / 10));
const WEEK = 7 * 1440;
export const weekIndex = (minute: number) => Math.floor(minute / WEEK);

export const edgeKey = (from: string, to: string) => `${from}>${to}`;

/** Índice de arestas (reconstruído a cada sincronização; nunca gravado). */
export class EdgeIndex {
  private map = new Map<string, SocialEdge>();
  private out = new Map<string, SocialEdge[]>();
  constructor(private state: SocialState) {
    for (const e of state.edges) this.add(e);
  }
  private add(e: SocialEdge) {
    this.map.set(edgeKey(e.from, e.to), e);
    const list = this.out.get(e.from);
    if (list) list.push(e);
    else this.out.set(e.from, [e]);
  }
  get(from: string, to: string): SocialEdge | undefined {
    return this.map.get(edgeKey(from, to));
  }
  from(id: string): readonly SocialEdge[] {
    return this.out.get(id) ?? [];
  }
  ensure(from: string, to: string, at: number): SocialEdge | null {
    const hit = this.get(from, to);
    if (hit) return hit;
    if (this.state.edges.length >= NpcRules.sim.maxEdges) {
      // Sem espaço: descarta a relação mais fraca e antiga entre NPCs (nunca as do protagonista nem as de família).
      let worst = -1;
      let worstScore = Infinity;
      this.state.edges.forEach((e, i) => {
        if (e.from === this.state.selfId || e.to === this.state.selfId || e.tags.length) return;
        const score = (e.dims.familiarity ?? 0) + (e.dims.affection ?? 0) + (e.dims.resentment ?? 0) + e.bond - (at - e.lastContact) / 14400;
        if (score < worstScore) {
          worstScore = score;
          worst = i;
        }
      });
      if (worst < 0) return null;
      const [gone] = this.state.edges.splice(worst, 1);
      this.map.delete(edgeKey(gone!.from, gone!.to));
      const list = this.out.get(gone!.from);
      if (list) list.splice(list.indexOf(gone!), 1);
    }
    const e: SocialEdge = { from, to, dims: {}, tags: [], bond: 0, since: at, lastContact: at, week: weekIndex(at), weekGain: 0, weekCounts: {} };
    this.state.edges.push(e);
    this.add(e);
    return e;
  }
}

/** Compatibilidade de personalidade e interesses (0–1). Semelhança atrai; diferenças complementares contam pouco. */
export function compatibility(a: TraitVector, b: TraitVector, interestsA: readonly string[], interestsB: readonly string[]): number {
  const keys: Array<keyof TraitVector> = ['curiosity', 'humor', 'sociability', 'honesty', 'loyalty', 'discipline', 'courage', 'empathy', 'competitiveness', 'creativity'];
  let diff = 0;
  for (const k of keys) diff += Math.abs(a[k] - b[k]);
  const sim = 1 - diff / (keys.length * 100);
  const shared = interestsA.filter((i) => interestsB.includes(i)).length;
  return Math.max(0, Math.min(1, 0.65 * sim + 0.12 * Math.min(3, shared)));
}

export interface InteractionInput {
  kind: InteractionKind;
  at: number;
  /** Traços de quem PERCEBE (B, em A→B o efeito é sobre como A vê B). */
  perceiver: TraitVector;
  /** Compatibilidade entre os dois (0–1). */
  compat: number;
  /** Multiplicador de contexto (ex.: semana representativa) — nunca ultrapassa o teto semanal. */
  weight?: number;
  /** Acontecimento significativo (permite ressentimento real). */
  significant?: boolean;
}

/**
 * Aplica o efeito de uma interação sobre a percepção de `e.from` a respeito de `e.to`.
 * Devolve a soma dos ganhos positivos aplicados (para relatórios).
 */
export function applyInteraction(e: SocialEdge, input: InteractionInput): number {
  const base = NpcRules.interaction[input.kind as keyof typeof NpcRules.interaction] as Partial<Record<DimensionId, number>> | undefined;
  const wk = weekIndex(input.at);
  if (e.week !== wk) {
    e.week = wk;
    e.weekGain = 0;
    e.weekCounts = {};
  }
  const n = e.weekCounts[input.kind] ?? 0;
  e.weekCounts[input.kind] = n + 1;
  e.lastContact = Math.max(e.lastContact, input.at);
  if (input.kind === 'apologize') return reconcile(e, input.at);
  if (!base) return 0;
  const p = input.perceiver;
  const decay = 1 / (1 + n * NpcRules.repeatDecay);
  const novelty = (e.dims.familiarity ?? 0) >= NpcRules.noveltyFamiliarityPivot && (input.kind === 'chat' || input.kind === 'joke') ? 0.6 : 1;
  const w = (input.weight ?? 1) * decay * novelty;
  // Personalidade de quem percebe: provocação dói mais em quem é sensível e menos em quem tem humor.
  const personal: Partial<Record<DimensionId, number>> = {};
  if (input.kind === 'tease') {
    const hurt = (p.sensitivity - p.humor) / 100;
    personal.resentment = 1 + 2 * Math.max(0, hurt);
    personal.affinity = hurt < -0.2 ? 1.5 : 0;
  }
  if (input.kind === 'joke') personal.affinity = p.humor / 50;
  if (input.kind === 'compete') personal.rivalry = p.competitiveness / 50;
  if (input.kind === 'help') personal.gratitude = 0.6 + p.empathy / 100;
  if (input.kind === 'argue' && !input.significant) personal.resentment = 0.4; // discordância comum: pouco e decai
  let gained = 0;
  for (const [dim, raw] of Object.entries(base) as Array<[DimensionId, number]>) {
    let v = raw * w;
    if (personal[dim] !== undefined) v *= personal[dim]!;
    if (dim === 'affinity' || dim === 'affection' || dim === 'comfort') v *= 0.6 + 0.8 * input.compat;
    // Rendimento decrescente pelo nível já alcançado: laços fortes levam meses, e a compatibilidade
    // define até onde a convivência sozinha leva (o resto exige acontecimentos marcantes).
    if (v > 0) {
      const cur = e.dims[dim] ?? 0;
      const ceil = dim === 'familiarity' ? 105 : dim === 'respect' || dim === 'admiration' ? 90 : 35 + 60 * input.compat;
      v *= Math.max(0, (ceil - cur) / ceil);
    }
    if (v > 0 && dim !== 'resentment' && dim !== 'rivalry' && dim !== 'distrust') {
      const room = NpcRules.weeklyGainCap - e.weekGain;
      if (room <= 0) continue;
      v = Math.min(v, room);
      e.weekGain += v;
      gained += v;
    }
    e.dims[dim] = clampFrac(e.dims[dim] ?? 0, v);
  }
  for (const [dim, v] of Object.entries(personal) as Array<[DimensionId, number]>) {
    if (base[dim] === undefined && v > 0 && dim === 'affinity') e.dims.affinity = clampFrac(e.dims.affinity ?? 0, v * w);
  }
  return gained;
}

/** Soma com resíduo fracionário determinístico (valores inteiros; meio ponto arredonda para cima). */
function clampFrac(cur: number, delta: number): number {
  return clamp(cur + delta);
}

/** Reconciliação (§59–§60): reduz ressentimento se houver base de afeto; repetir na semana não repara nada. */
export function reconcile(e: SocialEdge, at: number): number {
  if ((e.weekCounts.apologize ?? 0) > 1) return 0;
  const res = e.dims.resentment ?? 0;
  if (res <= 0) return 0;
  const base = (e.dims.affection ?? 0) + (e.dims.trust ?? 0) + e.bond;
  const cut = Math.round(Math.min(res, 6 + base / 12));
  e.dims.resentment = clamp(res - cut);
  e.dims.comfort = clamp((e.dims.comfort ?? 0) + 1);
  e.lastContact = at;
  return cut;
}

/** Passagem do tempo sem contato (chamada por semana): esfriamento, consolidação e esquecimento de mágoas. */
export function weeklyDrift(e: SocialEdge, now: number): void {
  const aff = e.dims.affection ?? 0;
  const trust = e.dims.trust ?? 0;
  if (aff >= 40 && trust >= 30 && now - e.lastContact < 30 * 1440) e.bond = clamp(e.bond + NpcRules.bondGrowthPerWeek * (aff + trust) / 100);
  const idleDays = (now - e.lastContact) / 1440;
  const perWeek = NpcRules.driftPerMonth / 4.3;
  if (idleDays > NpcRules.driftAfterDays && !e.tags.includes('family')) {
    const scale = 1 - e.bond / 100;
    const floor = Math.round(e.bond * NpcRules.bondFloorFraction);
    if (aff > floor) e.dims.affection = clamp(Math.max(floor, aff - perWeek * scale));
    if ((e.dims.comfort ?? 0) > floor) e.dims.comfort = clamp(Math.max(floor, (e.dims.comfort ?? 0) - perWeek * scale));
  }
  const res = e.dims.resentment ?? 0;
  if (res > 0 && res < 45) e.dims.resentment = clamp(res - NpcRules.resentmentDecayPerMonth / 4.3);
}

export interface AgeContext {
  fromAge: number | null;
  toAge: number | null;
}

/** Categorias derivadas (§53), da mais forte para a mais fraca. Nunca armazenadas. */
export function categoriesOf(e: SocialEdge | undefined): SocialCategoryId[] {
  if (!e) return ['stranger'];
  const d = e.dims;
  const C = NpcRules.categories;
  const ge = (req: Partial<Record<DimensionId, number>>) => Object.entries(req).every(([k, v]) => (d[k as DimensionId] ?? 0) >= (v ?? 0));
  const out: SocialCategoryId[] = [];
  if (e.tags.includes('family') || e.tags.includes('parent') || e.tags.includes('child') || e.tags.includes('sibling')) out.push('family');
  if (e.tags.includes('partner') || e.tags.includes('married') || e.tags.includes('engaged')) out.push('partner');
  // Etiquetas descrevem o papel de QUEM VÊ (from): "mentor" em A→B = A orienta B, logo B é aprendiz de A.
  if (e.tags.includes('mentor')) out.push('apprentice');
  if (e.tags.includes('apprentice')) out.push('mentor');
  if (ge(C.enemy)) out.push('enemy');
  else if (ge(C.adversary)) out.push('adversary');
  if (ge(C.bestFriend)) out.push('best-friend');
  else if (ge(C.closeFriend)) out.push('close-friend');
  else if (ge(C.friend)) out.push('friend');
  if (ge(C.rival)) out.push('rival');
  if (ge(C.ally) && !out.includes('friend') && !out.includes('close-friend') && !out.includes('best-friend')) out.push('ally');
  if ((d.romance ?? 0) >= 40 && !out.includes('partner')) out.push('romantic-interest');
  if (e.tags.includes('classmate') || e.tags.includes('teammate') || e.tags.includes('employee') || e.tags.includes('employer')) out.push('colleague');
  if (!out.length) out.push((d.familiarity ?? 0) >= C.acquaintance.familiarity ? 'acquaintance' : 'stranger');
  return out;
}

/** Faixa qualitativa de uma dimensão (o que a interface mostra quando os números estão ocultos). */
export function bandOf(v: number | undefined): 'nenhum' | 'baixo' | 'moderado' | 'alto' | 'muito alto' {
  const x = v ?? 0;
  if (x < 8) return 'nenhum';
  if (x < 30) return 'baixo';
  if (x < 55) return 'moderado';
  if (x < 80) return 'alto';
  return 'muito alto';
}

/** Atitude geral (−100 a 100) de A para B: positiva com afeto e confiança, negativa com ressentimento. */
export function attitude(e: SocialEdge | undefined): number {
  if (!e) return 0;
  const d = e.dims;
  return Math.max(-100, Math.min(100, Math.round((d.affection ?? 0) * 0.5 + (d.trust ?? 0) * 0.3 + (d.affinity ?? 0) * 0.2 - (d.resentment ?? 0) * 0.8 - (d.distrust ?? 0) * 0.4)));
}
