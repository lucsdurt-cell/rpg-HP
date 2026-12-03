/**
 * Normalização de texto para pesquisa local (§80): minúsculas, sem acentos, tokens ≥ 2 letras,
 * sem palavras vazias comuns do português. Pesquisa "pocao" encontra "Poção".
 */
const STOPWORDS = new Set([
  'a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'e', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'uns', 'umas',
  'por', 'para', 'com', 'sem', 'que', 'se', 'ao', 'aos', 'ou', 'the', 'of', 'and', 'to', 'pelo', 'pela', 'sua', 'seu',
]);

export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function tokenize(s: string, max = 400): string[] {
  const out = new Set<string>();
  for (const raw of normalizeText(s).split(/[^a-z0-9]+/)) {
    if (raw.length < 2 || STOPWORDS.has(raw)) continue;
    out.add(raw.slice(0, 40));
    if (out.size >= max) break;
  }
  return [...out];
}

/** Tokens da consulta; cada um deve casar como prefixo de algum termo do registro. */
export function queryTokens(q: string): string[] {
  return tokenize(q, 12);
}

/** Trecho curto ao redor do primeiro termo encontrado (somente de texto já autorizado). */
export function snippet(text: string, tokens: readonly string[], radius = 70): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const norm = normalizeText(clean);
  let pos = -1;
  for (const tk of tokens) {
    const i = norm.indexOf(tk);
    if (i >= 0 && (pos < 0 || i < pos)) pos = i;
  }
  if (pos < 0) return clean.length > radius * 2 ? `${clean.slice(0, radius * 2)}…` : clean;
  const start = Math.max(0, pos - radius);
  const end = Math.min(clean.length, pos + radius);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}
