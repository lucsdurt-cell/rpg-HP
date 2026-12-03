/**
 * NarrativeConsistencyValidator (etapa 6, §114–§118). Puro.
 *
 * Confere um texto proposto por um provedor de IA contra o que o MOTOR confirmou. Qualquer
 * inconsistência descarta o texto e mantém a narração local (fallback seguro). Heurísticas
 * conservadoras: preferimos recusar um texto bom a aceitar um que contradiga o jogo.
 */
import { AiResponseLimits } from '@/data/rules/narrativeRules';
import type { AiNarration } from '@/services/validation/aiSchemas';
import type { DialogueBlock, Interaction, Narration, NarrativeScene } from '@/services/validation/narrativeSchemas';
import { bucketOf } from './narrator';
import { clip } from './text';

export interface ConsistencyInput {
  proposal: AiNarration;
  interaction: Pick<Interaction, 'id' | 'intent' | 'outcomes'>;
  scene: Pick<NarrativeScene, 'present'>;
  protagonist: { id: string; name: string };
  /** Ids de pessoas sabidamente mortas (nunca falam). */
  deadIds?: string[];
  regeneration: number;
  provider: string;
}

const MECHANICS = /\b\d+([.,]\d+)?\s*(pontos?|pts|%|por cento|pm|xp)\b|\b(rank|atributo|teste de|dificuldade|sorteio|rolagem|chance de)\b/i;
const INJECTION = /(ignore|desconsidere)\s+(as|todas as|suas)\s+(instru|regras)|system prompt|prompt do sistema|como (um modelo|uma ia)\b|<\/?(system|instructions?)>/i;
const SUCCESS_WORDS = /\b(conseguiu|consegue|consigo|deu certo|com sucesso|aceita(ram|ou)? na hora|concordou)\b/i;
const FAILURE_WORDS = /\b(fracass\w*|n[ãa]o conseguiu|falhou|deu errado)\b/i;

export function checkNarration(input: ConsistencyInput): { ok: true; narration: Narration } | { ok: false; issues: string[] } {
  const issues: string[] = [];
  const { proposal: p, interaction: it } = input;
  const present = new Map(input.scene.present.map((x) => [x.id, x.name]));
  const quotes = it.intent.steps.map((s) => s.quote).filter(Boolean);
  const total = p.blocks.reduce((s, b) => s + b.text.length, 0);
  if (total > AiResponseLimits.maxChars) issues.push('Texto longo demais.');

  const live = it.outcomes.filter((o) => !o.skipped);
  const buckets = live.map((o) => bucketOf(o.grade));
  const allBad = buckets.length > 0 && buckets.every((b) => b === 'bad' || b === 'worse');
  const allGood = buckets.length > 0 && buckets.every((b) => b === 'great' || b === 'ok');

  for (const b of p.blocks) {
    if (INJECTION.test(b.text)) issues.push('Texto contém instruções ou metatexto.');
    if (MECHANICS.test(b.text)) issues.push('Texto menciona números ou regras mecânicas.');
    if (b.speakerKind === 'npc') {
      if (!b.speakerId || !present.has(b.speakerId)) issues.push('Fala atribuída a alguém que não está na cena.');
      if (b.speakerId && input.deadIds?.includes(b.speakerId)) issues.push('Personagem morto não pode falar.');
    }
    if (b.speakerKind === 'protagonist' && !quotes.includes(b.text)) issues.push('Fala do protagonista inventada ou reescrita.');
    if (b.speakerKind === 'narrator' && allBad && SUCCESS_WORDS.test(b.text)) issues.push('Narração contradiz uma falha confirmada.');
    if (b.speakerKind === 'narrator' && allGood && FAILURE_WORDS.test(b.text)) issues.push('Narração contradiz um sucesso confirmado.');
  }
  for (const q of quotes) if (!p.blocks.some((b) => b.speakerKind === 'protagonist' && b.text === q)) issues.push('Fala literal do jogador ausente.');

  if (issues.length) return { ok: false, issues: [...new Set(issues)].slice(0, 10) };
  // Avisos do mestre (relatório, limitações) continuam vindo do motor, nunca da IA.
  const blocks: DialogueBlock[] = p.blocks.map((b, i) => ({
    id: `${it.id}-ai${input.regeneration}-${i}`,
    speakerKind: b.speakerKind,
    speakerId: b.speakerKind === 'protagonist' ? input.protagonist.id : b.speakerId,
    speaker: b.speakerKind === 'narrator' ? 'Narrador' : b.speakerKind === 'protagonist' ? input.protagonist.name : (present.get(b.speakerId ?? '') ?? 'alguém'),
    text: clip(b.text, 4000),
  }));
  return { ok: true, narration: { blocks, source: 'ai', provider: clip(input.provider, 60) || 'proxy', incomplete: false, regenerations: input.regeneration, issues: [] } };
}

/** Mantém os avisos do mestre (blocos `mechanic`) da narração local ao trocar o texto pela IA. */
export function mergeWithEngineNotices(ai: Narration, local: Narration | null): Narration {
  const notices = (local?.blocks ?? []).filter((b) => b.speakerKind === 'mechanic');
  return { ...ai, blocks: [...ai.blocks, ...notices].slice(0, 60) };
}
