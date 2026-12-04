/**
 * Composição de falas dos NPCs (etapa 9, bloco 9K, §127–§136). Pura e determinística.
 *
 * A fala é montada a partir da INTENÇÃO comunicativa, do perfil de voz (formalidade, humor,
 * franqueza…), do humor do momento, da relação com quem ouve e do que o NPC SABE. Frases curtas e
 * originais (`data/npc/dialogue.ts`); nunca falas dos livros. Quando o NPC não sabe do assunto, ele
 * admite (§131). O narrador com IA pode reescrever o texto, nunca o conteúdo decidido aqui.
 */
import { INTENT_LINES, MOOD_PREFIX, RELATION_TONE, TOPICS, UNKNOWN_LINES } from '@/data/npc/dialogue';
import type { DialogueIntent } from '@/data/npc/vocabulary';
import { hashRoll } from '@/engine/history/core';
import type { DialogueVoiceProfile } from '@/types/npc';

export interface ComposeInput {
  intent: DialogueIntent;
  voice: DialogueVoiceProfile;
  /** Humor geral (−100 a 100). */
  mood: number;
  /** Atitude do NPC para quem ouve (−100 a 100). */
  attitude: number;
  listenerName: string;
  /** Assunto (chave de `TOPICS` ou texto curto). */
  topic: string | null;
  /** O NPC sabe do assunto? (false = admite que não sabe). */
  knows: boolean;
  seed: string;
}

export interface ComposedLine {
  text: string;
  register: 'informal' | 'neutral' | 'formal';
  /** Fatores usados (para depuração e testes). */
  factors: string[];
}

const pick = <T,>(list: readonly T[], seed: string, key: string): T => list[Math.floor(hashRoll(seed, key) * list.length) % list.length]!;

export function composeLine(input: ComposeInput): ComposedLine {
  const v = input.voice;
  const factors: string[] = [];
  const register: ComposedLine['register'] = v.formality >= 65 ? 'formal' : v.formality <= 35 ? 'informal' : 'neutral';
  factors.push(`registro:${register}`);
  const topicText = input.topic ? (TOPICS[input.topic] ?? input.topic) : 'isso';
  if (!input.knows && (input.intent === 'explain' || input.intent === 'advise' || input.intent === 'share')) {
    factors.push('não-sabe');
    return { text: pick(UNKNOWN_LINES, input.seed, 'unknown'), register, factors };
  }
  let intent = input.intent;
  // Franqueza baixa suaviza discordâncias; humor alto troca explicações curtas por piada às vezes.
  if (intent === 'disagree' && v.directness < 35) {
    intent = 'advise';
    factors.push('suaviza');
  }
  if (intent === 'greet' && v.humor >= 75 && hashRoll(input.seed, 'joke-greet') < 0.4) {
    intent = 'joke';
    factors.push('humor');
  }
  const lines = INTENT_LINES[intent][register].length ? INTENT_LINES[intent][register] : INTENT_LINES[intent].neutral;
  let text = pick(lines, input.seed, `line:${intent}`).replaceAll('{t}', topicText).replaceAll('{n}', input.listenerName);
  if (input.mood <= -30 && intent !== 'console') {
    text = `${pick(MOOD_PREFIX.bad, input.seed, 'mood')} ${text}`;
    factors.push('humor-ruim');
  } else if (input.mood >= 40 && v.warmth >= 50) {
    text = `${pick(MOOD_PREFIX.good, input.seed, 'mood')} ${text}`;
    factors.push('humor-bom');
  }
  if (input.attitude >= 55 && v.warmth >= 45 && (intent === 'share' || intent === 'console' || intent === 'advise')) {
    text = `${text} ${pick(RELATION_TONE.close, input.seed, 'tone')}`;
    factors.push('próximo');
  } else if (input.attitude <= -50) {
    text = `${text} ${pick(RELATION_TONE.hostile, input.seed, 'tone')}`;
    factors.push('hostil');
  } else if (input.attitude <= -20) {
    text = `${text} ${pick(RELATION_TONE.cold, input.seed, 'tone')}`;
    factors.push('frio');
  }
  // Prolixidade alta acrescenta um hábito verbal próprio (descrito, nunca citado dos livros).
  if (v.verbosity >= 70 && v.quirks.length && hashRoll(input.seed, 'quirk') < 0.35) factors.push(`hábito:${pick(v.quirks, input.seed, 'q')}`);
  return { text, register, factors };
}
