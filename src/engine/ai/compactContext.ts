/**
 * Otimização de contexto para modelos locais (etapa 7.1). Puro.
 *
 * Modelos WebLLM têm janela pequena (4096 tokens). O pacote de narração é reduzido em ordem
 * de prioridade, preservando SEMPRE os fatos críticos (resultado confirmado pelo motor,
 * consequências, falas literais do jogador e presentes na cena):
 *   1. memórias limitadas ao orçamento e recortadas;
 *   2. resumo recente limitado;
 *   3. situação da cena recortada;
 *   4. se ainda exceder: remove frases a não repetir, o resumo hierárquico (7.2), memórias,
 *      depois o resumo recente, depois o estilo personalizado.
 * Os fatos de continuidade (data, casa, capítulo, decisão pendente) nunca são removidos.
 * Devolve o que foi descartado para a interface informar (nunca descarta em silêncio).
 */
import type { NarrationRequest } from '@/engine/narrative/aiContext';

export interface CompactBudget {
  contextWindow: number;
  outputTokens: number;
  maxMemories: number;
  maxRecent: number;
  situationChars: number;
  memoryChars: number;
  safety: number;
}

export interface CompactResult {
  request: NarrationRequest;
  estimatedInputTokens: number;
  inputBudget: number;
  dropped: string[];
  fits: boolean;
}

const clip = (s: string, n: number) => (s.length <= n ? s : `${s.slice(0, Math.max(0, n - 1)).trimEnd()}…`);

export const estimateRequestTokens = (r: NarrationRequest) => Math.ceil((r.system.length + r.task.length + JSON.stringify(r.payload).length) / 4);

export function compactNarrationRequest(req: NarrationRequest, b: CompactBudget): CompactResult {
  const inputBudget = Math.floor(b.contextWindow * b.safety) - b.outputTokens;
  const dropped: string[] = [];
  const u = req.payload.dados_nao_confiaveis;
  const memorias = u.memorias.slice(0, b.maxMemories).map((m) => clip(m, b.memoryChars));
  if (u.memorias.length > memorias.length) dropped.push(`${u.memorias.length - memorias.length} memória(s) menos relevante(s)`);
  const resumo = u.resumo_recente.slice(-b.maxRecent);
  if (u.resumo_recente.length > resumo.length) dropped.push(`${u.resumo_recente.length - resumo.length} item(ns) do resumo recente`);
  let out: NarrationRequest = {
    ...req,
    payload: {
      ...req.payload,
      cena: { ...req.payload.cena, situacao: clip(req.payload.cena.situacao, b.situationChars) },
      dados_nao_confiaveis: { ...u, memorias, resumo_recente: resumo },
    },
  };
  // Remoções adicionais, uma de cada vez, até caber.
  const steps: Array<[string, (r: NarrationRequest) => NarrationRequest | null]> = [
    // 7.2: a lista "não repetir" e o resumo hierárquico saem primeiro (um item por vez).
    ['trechos dos livros', (r) => (r.payload.dados_nao_confiaveis.trechos_de_referencia?.length ? { ...r, payload: { ...r.payload, dados_nao_confiaveis: { ...r.payload.dados_nao_confiaveis, trechos_de_referencia: r.payload.dados_nao_confiaveis.trechos_de_referencia.slice(0, -1) } } } : null)],
    ['contexto da época', (r) => (r.payload.epoca?.length ? { ...r, payload: { ...r.payload, epoca: r.payload.epoca.slice(0, -1) } } : null)],
    ['frases a não repetir', (r) => (r.payload.dados_nao_confiaveis.nao_repetir?.length ? { ...r, payload: { ...r.payload, dados_nao_confiaveis: { ...r.payload.dados_nao_confiaveis, nao_repetir: r.payload.dados_nao_confiaveis.nao_repetir.slice(1) } } } : null)],
    ['resumo hierárquico', (r) => (r.payload.dados_nao_confiaveis.resumo_hierarquico?.length ? { ...r, payload: { ...r.payload, dados_nao_confiaveis: { ...r.payload.dados_nao_confiaveis, resumo_hierarquico: r.payload.dados_nao_confiaveis.resumo_hierarquico.slice(1) } } } : null)],
    ['memórias restantes', (r) => (r.payload.dados_nao_confiaveis.memorias.length ? { ...r, payload: { ...r.payload, dados_nao_confiaveis: { ...r.payload.dados_nao_confiaveis, memorias: r.payload.dados_nao_confiaveis.memorias.slice(0, -1) } } } : null)],
    ['resumo recente', (r) => (r.payload.dados_nao_confiaveis.resumo_recente.length ? { ...r, payload: { ...r.payload, dados_nao_confiaveis: { ...r.payload.dados_nao_confiaveis, resumo_recente: [] } } } : null)],
    ['estilo personalizado', (r) => (r.payload.preferencias.estilo_personalizado ? { ...r, payload: { ...r.payload, preferencias: { ...r.payload.preferencias, estilo_personalizado: '' } } } : null)],
    ['parte da situação da cena', (r) => (r.payload.cena.situacao.length > 160 ? { ...r, payload: { ...r.payload, cena: { ...r.payload.cena, situacao: clip(r.payload.cena.situacao, 160) } } } : null)],
  ];
  for (const [label, step] of steps) {
    while (estimateRequestTokens(out) > inputBudget) {
      const next = step(out);
      if (!next) break;
      out = next;
      if (!dropped.includes(label)) dropped.push(label);
    }
  }
  const estimatedInputTokens = estimateRequestTokens(out);
  return { request: out, estimatedInputTokens, inputBudget, dropped, fits: estimatedInputTokens <= inputBudget };
}
