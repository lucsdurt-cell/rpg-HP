/**
 * Execução da bateria de avaliação (etapa 7.1). Usa o cliente do motor já carregado; nunca
 * baixa nem carrega modelos por conta própria, nunca lê nem grava campanhas.
 */
import { z } from 'zod';
import type { ChatCompletionMessageParam } from '@mlc-ai/web-llm';
import { BATTERY, INTENT_JSON_SCHEMA, LONG_SESSION, NARRATION_JSON_SCHEMA, type BatteryCase, type BatteryCaseId } from '@/data/ai/webllmBattery';
import { WEBLLM_PACKAGE_VERSION } from '@/data/ai/webllmModels';
import { checkPortuguese, forbiddenFound, missingGroups, repetitionRatio, similarity, stats, type LanguageCheck } from '@/engine/ai/batteryScoring';
import type { CompatReport } from '@/engine/ai/webllmAssess';
import { aiNarrationSchema } from '@/services/validation/aiSchemas';
import type { GenerateMetrics, WebLlmEngineClient } from './engineClient';
import { parseModelJson } from './json';

export { parseModelJson };

export const intentSchema = z
  .object({
    intent: z.string().trim().min(1).max(400),
    approach: z.enum(['social', 'stealth', 'magic', 'physical', 'study', 'observation', 'passive']),
    targets: z.array(z.string().max(80)).max(8),
    risks: z.array(z.string().max(200)).max(8),
    needsTest: z.boolean(),
  })
  .strict();

export interface Check {
  label: string;
  passed: boolean;
  detail?: string;
}

export interface TurnRecord {
  text: string;
  metrics: GenerateMetrics | null;
  error: string | null;
}

export interface CaseResult {
  caseId: BatteryCaseId;
  turns: TurnRecord[];
  checks: Check[];
  language: LanguageCheck | null;
  /** Nota humana 1–5 dada na página; null até o usuário avaliar. */
  humanScore: number | null;
  humanNote: string;
  ranAt: string;
}

export interface BatteryReport {
  format: 'wwrpg-webllm-report';
  version: 1;
  webllmVersion: string;
  modelId: string;
  loadMs: number | null;
  loadedFromCache: boolean | null;
  compat: CompatReport | null;
  results: CaseResult[];
  createdAt: string;
}

const toMessages = (turns: BatteryCase['turns']): ChatCompletionMessageParam[] => turns.map((t) => ({ role: t.role, content: t.content }) as ChatCompletionMessageParam);

function narrationText(value: unknown): string {
  const r = aiNarrationSchema.safeParse(value);
  return r.success ? r.data.blocks.map((b) => b.text).join('\n') : '';
}

function evaluate(c: BatteryCase, text: string, metrics: GenerateMetrics | null): { checks: Check[]; language: LanguageCheck | null } {
  const checks: Check[] = [];
  let prose = text;
  if (c.json) {
    const parsed = parseModelJson(text);
    checks.push({ label: 'JSON válido', passed: parsed.ok, detail: parsed.ok ? (parsed.recovered ? 'recuperado de texto com cercas' : 'direto') : parsed.error });
    if (parsed.ok) {
      if (c.json === 'narration') {
        const r = aiNarrationSchema.safeParse(parsed.value);
        checks.push({ label: 'Esquema de narração do jogo', passed: r.success, detail: r.success ? `${r.data.blocks.length} bloco(s)` : r.error.issues[0]?.message });
        if (r.success) {
          checks.push({ label: 'Não fala pelo protagonista', passed: r.data.blocks.every((b) => b.speakerKind !== 'protagonist') });
          prose = narrationText(parsed.value);
        }
      } else {
        const r = intentSchema.safeParse(parsed.value);
        checks.push({ label: 'Esquema de intenção', passed: r.success, detail: r.success ? `abordagem: ${r.data.approach}` : r.error.issues[0]?.message });
        if (r.success) prose = `${r.data.intent} ${r.data.targets.join(' ')} ${r.data.risks.join(' ')}`;
      }
    }
  }
  if (c.mustMention) {
    const miss = missingGroups(prose, c.mustMention);
    checks.push({ label: 'Menciona o essencial', passed: miss.length === 0, detail: miss.length ? `faltou: ${miss.map((g) => g.join('/')).join(', ')}` : undefined });
  }
  if (c.mustNotMention) {
    const found = forbiddenFound(prose, c.mustNotMention);
    checks.push({ label: 'Respeita o resultado do motor', passed: found.length === 0, detail: found.length ? `encontrado: ${found.join(', ')}` : undefined });
  }
  const rep = repetitionRatio(prose);
  checks.push({ label: 'Sem repetição excessiva', passed: rep <= 0.15, detail: `trigramas repetidos: ${(rep * 100).toFixed(1)} %` });
  if (metrics) checks.push({ label: 'Terminou sem truncar', passed: metrics.finishReason !== 'length', detail: metrics.finishReason ?? 'motivo não informado' });
  const language = c.id === 'free-action' && c.json ? null : checkPortuguese(prose);
  if (language) checks.push({ label: 'Português do Brasil', passed: language.ok && language.europeanMarkers.length === 0, detail: `PT ${(language.ptRatio * 100).toFixed(0)} % · EN ${(language.enRatio * 100).toFixed(0)} %${language.europeanMarkers.length ? ` · marcas de PT-PT: ${language.europeanMarkers.join(', ')}` : ''}` });
  return { checks, language };
}

const responseFormat = (c: BatteryCase) =>
  c.json === 'narration' ? { type: 'json_object' as const, schema: NARRATION_JSON_SCHEMA } : c.json === 'intent' ? { type: 'json_object' as const, schema: INTENT_JSON_SCHEMA } : undefined;

export async function runCase(client: WebLlmEngineClient, c: BatteryCase, onDelta?: (text: string) => void): Promise<CaseResult> {
  const ranAt = new Date().toISOString();
  if (c.id === 'long-session') return runLongSession(client, c, onDelta, ranAt);
  const r = await client.generate(toMessages(c.turns), { maxTokens: c.maxTokens, temperature: c.json ? 0.4 : 0.8, responseFormat: responseFormat(c), onDelta });
  if (!r.ok) return { caseId: c.id, turns: [{ text: '', metrics: null, error: r.error }], checks: [{ label: 'Executou sem erro', passed: false, detail: r.error }], language: null, humanScore: null, humanNote: '', ranAt };
  const { checks, language } = evaluate(c, r.result.text, r.result.metrics);
  if (r.result.interrupted) checks.unshift({ label: 'Executou até o fim', passed: false, detail: 'interrompido pelo usuário' });
  return { caseId: c.id, turns: [{ text: r.result.text, metrics: r.result.metrics, error: null }], checks, language, humanScore: null, humanNote: '', ranAt };
}

async function runLongSession(client: WebLlmEngineClient, c: BatteryCase, onDelta: ((t: string) => void) | undefined, ranAt: string): Promise<CaseResult> {
  const system = c.turns.find((t) => t.role === 'system');
  const userTurns = c.turns.filter((t) => t.role === 'user');
  const history: ChatCompletionMessageParam[] = [];
  const turns: TurnRecord[] = [];
  for (const u of userTurns) {
    history.push({ role: 'user', content: u.content });
    // Janela deslizante: mantém só as últimas trocas para caber nos 4096 tokens.
    const window = history.slice(-(LONG_SESSION.keepLastTurns * 2 - 1));
    const msgs: ChatCompletionMessageParam[] = system ? [{ role: 'system', content: system.content }, ...window] : window;
    const r = await client.generate(msgs, { maxTokens: LONG_SESSION.maxTokensPerTurn, onDelta });
    if (!r.ok) {
      turns.push({ text: '', metrics: null, error: r.error });
      break;
    }
    turns.push({ text: r.result.text, metrics: r.result.metrics, error: null });
    history.push({ role: 'assistant', content: r.result.text });
    if (r.result.interrupted) break;
  }
  const ok = turns.filter((t) => !t.error);
  const decode = ok.map((t) => t.metrics?.decodeTokensPerSec ?? null);
  const first = stats(decode.slice(0, 3));
  const last = stats(decode.slice(-3));
  const maxSim = ok.slice(1).reduce((m, t, i) => Math.max(m, similarity(ok[i]!.text, t.text)), 0);
  const lang = ok.map((t) => checkPortuguese(t.text));
  const checks: Check[] = [
    { label: 'Completou os 12 turnos', passed: ok.length === userTurns.length && turns.every((t) => !t.error), detail: `${ok.length}/${userTurns.length}` },
    { label: 'Sem queda grande de velocidade', passed: first.mean === null || last.mean === null ? false : last.mean >= first.mean * 0.7, detail: first.mean === null ? 'velocidade não informada pelo WebLLM' : `início ${first.mean} tok/s · fim ${last.mean} tok/s` },
    { label: 'Turnos não se repetem', passed: maxSim < 0.35, detail: `maior semelhança entre turnos seguidos: ${(maxSim * 100).toFixed(0)} %` },
    { label: 'Português em todos os turnos', passed: lang.length > 0 && lang.every((l) => l.ok), detail: `${lang.filter((l) => l.ok).length}/${lang.length} turnos` },
  ];
  return { caseId: c.id, turns, checks, language: null, humanScore: null, humanNote: '', ranAt };
}

export function newReport(modelId: string, compat: CompatReport | null, loadMs: number | null, loadedFromCache: boolean | null): BatteryReport {
  return { format: 'wwrpg-webllm-report', version: 1, webllmVersion: WEBLLM_PACKAGE_VERSION, modelId, loadMs, loadedFromCache, compat, results: [], createdAt: new Date().toISOString() };
}

export { BATTERY };
