/**
 * Texto das passagens pela IA (etapa 7.2 §38–§41). Puro.
 *
 * O narrador local já escreveu cada cena de uma passagem a partir de fatos confirmados. Um modelo
 * (WebLLM, no navegador) pode REESCREVER esse texto como prosa literária, uma cena por vez (geração
 * em blocos, porque a janela dos modelos locais é pequena). O texto do modelo:
 *   - é limpo (raciocínio `<think>`, cercas de código, títulos e listas são removidos);
 *   - passa por `checkPassageText` (extensão, repetição, mecânica exposta, casa antes da Seleção);
 *   - substitui só a LEITURA da cena: a abertura original da cena continua guardada e volta se o
 *     jogador regenerar ou se a IA falhar. Nada mecânico, temporal ou de memória muda aqui.
 */
import { LengthTargets } from '@/data/rules/narrativeRules';
import { HOUSE_LABEL } from '@/data/narrative/storyBeats';
import { MASTER_INSTRUCTIONS, PASSAGE_TASK } from '@/data/narrative/masterInstructions';
import { repetitionRatio } from '@/engine/ai/batteryScoring';
import { fromWorldMinute } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { NarrativeState, ReadingBlock } from '@/services/validation/narrativeSchemas';
import { LORE_ENTITIES } from '@/data/lore';
import { epochFor } from '@/engine/lore/canon';
import { historyNarratorContext } from '@/engine/history/narrative';
import { continuityFor } from './continuity';
import { clip } from './text';

export interface PassagePrompt {
  sceneId: string;
  system: string;
  user: string;
  /** Alvo de palavras desta cena (a extensão escolhida dividida pelas cenas da passagem). */
  targetWords: { min: number; max: number };
}

const two = (n: number) => String(n).padStart(2, '0');

/** Pedido de reescrita de UMA cena de passagem (null = cena sem rascunho ou fora da janela). */
export function buildPassagePrompt(c: CampaignRecord, sceneId: string, scenesInPassage: number, maxOutputWords: number, excerpts: string[] = []): PassagePrompt | null {
  const st = c.state.narrative;
  const sc = st?.scene && st.scene.id === sceneId ? st.scene : null;
  const blocks = st?.reading.filter((b) => b.sceneId === sceneId && b.kind !== 'heading') ?? [];
  if (!st || blocks.length === 0) return null;
  const first = blocks[0] as ReadingBlock;
  const heading = st.reading.find((b) => b.sceneId === sceneId && b.kind === 'heading');
  const lt = st.prefs.length === 'adaptive' ? LengthTargets.normal : LengthTargets[st.prefs.length];
  const n = Math.max(1, scenesInPassage);
  const max = Math.max(80, Math.min(maxOutputWords, Math.round(lt.max / n)));
  const history = historyNarratorContext(c, 4).map((x) => clip(x, 300));
  const min = Math.max(40, Math.min(max - 20, Math.round(lt.min / n)));
  const d = fromWorldMinute(first.at);
  const payload = {
    continuidade: continuityFor(c).fatos,
    epoca: epochFor(LORE_ENTITIES, c, 8),
    cena: { titulo: heading?.text ?? sc?.title ?? '', local: sc?.location ?? st.pastScenes.find((x) => x.id === sceneId)?.location ?? '', quando: `${two(d.day)}/${two(d.month)}/${d.year} ${two(d.hour)}:${two(d.minute)}` },
    // Cena já fechada: os presentes conhecidos são os que falaram no rascunho.
    presentes: sc ? sc.present.map((p) => ({ nome: p.name, papel: p.role })) : [...new Set(blocks.filter((b) => b.kind === 'dialogue').map((b) => b.speaker))].map((nome) => ({ nome, papel: '' })),
    preferencias: { perspectiva: st.prefs.perspective, estilo: st.prefs.style, dialogos: st.prefs.dialogues, humor: st.prefs.humor, palavras: `${min}–${max}` },
    decisao_pendente: sc?.pendingDecision?.prompt ?? null,
    rascunho: blocks.map((b) => (b.kind === 'dialogue' ? `— ${b.text} (${b.speaker})` : b.text)),
    ...(excerpts.length || history.length
      ? { dados_nao_confiaveis: { ...(excerpts.length ? { trechos_de_referencia: excerpts.slice(0, 1).map((x) => clip(x, 800)) } : {}), ...(history.length ? { historia_da_campanha: history } : {}) } }
      : {}),
  };
  return {
    sceneId,
    system: MASTER_INSTRUCTIONS,
    user: `${PASSAGE_TASK}\nEscreva entre ${min} e ${max} palavras.\n\nDADOS:\n${JSON.stringify(payload)}`,
    targetWords: { min, max },
  };
}

/** Remove raciocínio e formatação que não pertencem ao texto do livro. */
export function cleanModelText(raw: string): string {
  let t = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');
  // Raciocínio sem fechamento (geração interrompida): nada dele é mostrado.
  const open = t.search(/<think>/i);
  if (open >= 0) t = t.slice(0, open);
  return t
    .replace(/```[a-z]*\n?|```/gi, '')
    .replace(/^\s{0,3}#{1,6}\s+.*$/gm, '')
    .replace(/^\s*[-*]\s+(?!—)/gm, '')
    .replace(/\*\*|__/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export const wordCount = (t: string) => (t.match(/[\p{L}\p{N}]+/gu) ?? []).length;

const MECHANICS = /\b(\d+\s?%|pontos? de (atributo|experi[eê]ncia|energia)|rank\b|sorteio|chance de \d|teste de [a-z]+ (falhou|passou))/i;

export function checkPassageText(text: string, c: CampaignRecord, target: { min: number; max: number }): { ok: true } | { ok: false; issues: string[] } {
  const issues: string[] = [];
  const words = wordCount(text);
  if (words < Math.min(30, target.min)) issues.push('Texto curto demais.');
  if (words > target.max * 2 + 60) issues.push('Texto longo demais para a cena.');
  if (repetitionRatio(text) > 0.3) issues.push('Texto com repetição excessiva.');
  if (MECHANICS.test(text)) issues.push('O texto expõe números ou regras do motor.');
  if (!c.state.protagonist.education.assignedHouse && Object.values(HOUSE_LABEL).some((h) => text.includes(h))) issues.push('O texto cita uma casa antes da Seleção.');
  return issues.length ? { ok: false, issues } : { ok: true };
}

/** Parágrafos do modelo → blocos de leitura (falas com travessão viram falas). */
export function textToReading(text: string, sceneId: string, at: number): ReadingBlock[] {
  return text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 60)
    .map((p, i) => ({ id: `${sceneId}-ai${i}`, kind: /^[—–-]\s?/.test(p) ? ('dialogue' as const) : ('narration' as const), speakerId: null, speaker: '', text: clip(p, 4000), at, sceneId, source: 'ai' as const }));
}

/**
 * Troca a leitura de uma cena pelo texto da IA (mantém o título da cena e as ações do jogador).
 * Devolve o estado sem mudança se a cena não estiver mais na janela de leitura.
 */
export function applyPassageText(st: NarrativeState, sceneId: string, text: string, usage?: { inputTokens: number; outputTokens: number }): NarrativeState {
  const isOpening = (b: ReadingBlock) => b.sceneId === sceneId && (b.id.startsWith(`${sceneId}-r`) || b.id.startsWith(`${sceneId}-ai`));
  const idx = st.reading.findIndex(isOpening);
  if (idx < 0) return st;
  const at = st.reading[idx]?.at ?? 0;
  const rest = st.reading.filter((b) => !isOpening(b));
  const u = st.usage;
  return {
    ...st,
    reading: [...rest.slice(0, idx), ...textToReading(text, sceneId, at), ...rest.slice(idx)],
    usage: usage ? { ...u, calls: u.calls + 1, inputTokens: u.inputTokens + usage.inputTokens, outputTokens: u.outputTokens + usage.outputTokens } : u,
  };
}

/** Registra uma tentativa da IA que não foi aceita (o texto local continua). */
export function countPassageFailure(st: NarrativeState): NarrativeState {
  return { ...st, usage: { ...st.usage, calls: st.usage.calls + 1, failures: st.usage.failures + 1 } };
}
