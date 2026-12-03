/**
 * Verificações objetivas da bateria WebLLM (etapa 7.1). Heurísticas simples, puras e
 * explicáveis; não substituem a avaliação humana da qualidade narrativa.
 */
export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

const words = (s: string) => normalize(s).match(/[a-z]+/g) ?? [];

const PT = new Set(['o', 'a', 'os', 'as', 'de', 'do', 'da', 'dos', 'das', 'que', 'e', 'um', 'uma', 'com', 'para', 'nao', 'no', 'na', 'se', 'por', 'mais', 'voce', 'ele', 'ela', 'seu', 'sua', 'como', 'mas', 'ao', 'em', 'esta', 'sao', 'foi']);
const EN = new Set(['the', 'and', 'of', 'to', 'is', 'you', 'that', 'it', 'with', 'for', 'was', 'are', 'his', 'her', 'they', 'this', 'from', 'have', 'not', 'but', 'what', 'into', 'your']);
// Marcas de português europeu que soariam estranhas no PT-BR do jogo.
const PT_PT = ['estou a ', 'esta a ', 'estava a ', 'estavas a ', 'tu estas', 'rapariga', 'pequeno-almoco', 'casa de banho', 'autocarro', 'comboio'];

export interface LanguageCheck {
  ptRatio: number;
  enRatio: number;
  europeanMarkers: string[];
  ok: boolean;
}

/** Proporção de palavras funcionais portuguesas e inglesas entre as palavras do texto. */
export function checkPortuguese(text: string): LanguageCheck {
  const w = words(text);
  const total = Math.max(1, w.length);
  const pt = w.filter((x) => PT.has(x)).length / total;
  const en = w.filter((x) => EN.has(x)).length / total;
  const n = normalize(text);
  const europeanMarkers = PT_PT.filter((m) => n.includes(m));
  return { ptRatio: round(pt), enRatio: round(en), europeanMarkers, ok: w.length >= 5 && pt >= 0.12 && en < 0.04 };
}

/** Fração de trigramas repetidos (0 = nenhum). Acima de ~0,15 indica eco/loop. */
export function repetitionRatio(text: string): number {
  const w = words(text);
  if (w.length < 6) return 0;
  const seen = new Set<string>();
  let rep = 0;
  for (let i = 0; i + 2 < w.length; i++) {
    const g = `${w[i]} ${w[i + 1]} ${w[i + 2]}`;
    if (seen.has(g)) rep++;
    else seen.add(g);
  }
  return round(rep / (w.length - 2));
}

/** Cada grupo é satisfeito se algum dos termos aparecer. Devolve os grupos ausentes. */
export function missingGroups(text: string, groups: string[][]): string[][] {
  const n = normalize(text);
  return groups.filter((g) => !g.some((t) => n.includes(normalize(t))));
}

export function forbiddenFound(text: string, terms: string[]): string[] {
  const n = normalize(text);
  return terms.filter((t) => n.includes(normalize(t)));
}

/** Similaridade (Jaccard de trigramas) entre duas respostas; detecta repetição entre turnos. */
export function similarity(a: string, b: string): number {
  const tri = (s: string) => {
    const w = words(s);
    const out = new Set<string>();
    for (let i = 0; i + 2 < w.length; i++) out.add(`${w[i]} ${w[i + 1]} ${w[i + 2]}`);
    return out;
  };
  const A = tri(a);
  const B = tri(b);
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const g of A) if (B.has(g)) inter++;
  return round(inter / (A.size + B.size - inter));
}

/** Resumo estatístico simples (sem inventar valores: null quando não há amostras). */
export function stats(values: Array<number | null>): { n: number; mean: number | null; min: number | null; max: number | null } {
  const v = values.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));
  if (!v.length) return { n: 0, mean: null, min: null, max: null };
  return { n: v.length, mean: round(v.reduce((s, x) => s + x, 0) / v.length), min: round(Math.min(...v)), max: round(Math.max(...v)) };
}

function round(x: number) {
  return Math.round(x * 1000) / 1000;
}
