/**
 * OutcomeNarrator LOCAL / LocalNarrativeProvider (etapa 6, §100). Puro.
 *
 * Descreve resultados JÁ confirmados pelo motor. Preserva falas do jogador literalmente (§35),
 * mantém a perspectiva (§68), separa narrativa de relatório mecânico (§82) e respeita a extensão
 * preferida (§66). A variação de texto vem de hash (operação + regeneração): regenerar muda só as
 * palavras, nunca o resultado (§89). Não simula uma IA avançada: frases curtas e honestas.
 */
import { findAction } from '@/data/narrative/actionCatalog';
import { ATTEMPT, IMPOSSIBLE_TEXT, MIXED_COST, PASSIVE_WORLD, RESULT, SPELL_ATTEMPT, UNSUPPORTED_NOTE, type Bucket } from '@/data/narrative/outcomeTexts';
import type { DialogueBlock, Interaction, Narration, NarrativePrefs, NarrativeScene, OutcomeGrade, StepOutcome } from '@/services/validation/narrativeSchemas';
import { capitalize, clip, pick, voice, type Voice } from './text';

export function bucketOf(grade: OutcomeGrade): Bucket | null {
  switch (grade) {
    case 'exceptional':
    case 'complete':
      return 'great';
    case 'success':
      return 'ok';
    case 'partial':
    case 'success-at-cost':
    case 'inconclusive':
      return 'mixed';
    case 'failure':
      return 'bad';
    case 'failure-with-consequence':
    case 'severe-failure':
      return 'worse';
    case 'automatic':
      return 'auto';
    default:
      return null;
  }
}

const LENGTH_LINES: Record<NarrativePrefs['length'], number> = { 'very-brief': 2, brief: 3, moderate: 5, detailed: 7, extensive: 9, adaptive: 6 };

export interface NarrateInput {
  interaction: Pick<Interaction, 'id' | 'originalText' | 'choiceText' | 'intent' | 'outcomes'>;
  scene: Pick<NarrativeScene, 'present' | 'kind'>;
  voice: Voice;
  prefs: NarrativePrefs;
  protagonistId: string;
  regeneration: number;
  /** Detalhe observável escolhido pelo motor para observar/investigar com sucesso. */
  detailFor: (stepIndex: number) => string;
}

export function narrateLocal(input: NarrateInput): Narration {
  const { interaction: it, voice: v, prefs } = input;
  const blocks: DialogueBlock[] = [];
  const key = `${it.id}:r${input.regeneration}`;
  const push = (speakerKind: DialogueBlock['speakerKind'], speaker: string, speakerId: string | null, text: string) => {
    const t = text.trim();
    if (t) blocks.push({ id: `${it.id}-b${blocks.length}`, speakerKind, speakerId, speaker, text: clip(t, 4000) });
  };
  const nameOf = (id: string | undefined) => input.scene.present.find((p) => p.id === id)?.name ?? 'alguém';
  const max = LENGTH_LINES[prefs.length];
  const dialoguesOn = prefs.dialogues !== 'few';

  it.outcomes.forEach((o: StepOutcome, i) => {
    if (o.skipped) return;
    const step = it.intent.steps[i];
    const target = nameOf(step?.targetIds[0]);
    const k = `${key}:${i}`;
    if (o.grade === 'meta') {
      push('mechanic', 'Mestre', null, o.summary);
      o.report.forEach((r) => push('mechanic', 'Mestre', null, r));
      return;
    }
    if (o.grade === 'clarification' || o.grade === 'blocked') {
      push('narrator', 'Narrador', null, voice(o.reason || o.summary, v));
      return;
    }
    if (o.grade === 'impossible') {
      push('narrator', 'Narrador', null, voice(IMPOSSIBLE_TEXT, v));
      return;
    }
    const attempt = ATTEMPT[o.actionId] ?? ATTEMPT.improvise ?? ['⟨Você age|{n} age|Ajo⟩.'];
    const stepText = step?.text ?? it.originalText;
    push('narrator', 'Narrador', null, voice(pick(attempt, `${k}:a`).replace(/\{t\}/g, target).replace(/\{a\}/g, clip(stepText, 200)), v));
    // Fala literal do jogador (nunca reescrita, §35).
    if (step?.quote) push('protagonist', v.name, input.protagonistId, step.quote);
    if (o.grade === 'unsupported') {
      if (o.actionId === 'cast-spell') push('narrator', 'Narrador', null, voice(pick(SPELL_ATTEMPT, `${k}:sp`), v));
      const def = findAction(o.actionId);
      if (def?.futureStage) push('mechanic', 'Limitação', null, UNSUPPORTED_NOTE(def.futureStage));
    } else {
      const b = bucketOf(o.grade);
      if (b && b !== 'auto') {
        const table = RESULT[o.actionId] ?? RESULT.default!;
        const list = table[b] ?? RESULT.default![b] ?? [''];
        const line = pick(list, `${k}:r`).replace(/\{t\}/g, target).replace(/\{x\}/g, input.detailFor(i));
        push('narrator', 'Narrador', null, capitalize(voice(line, v)));
        if (o.grade === 'success-at-cost') push('narrator', 'Narrador', null, voice(pick(MIXED_COST, `${k}:c`), v));
      }
    }
    // Reações (falas/gestos de NPCs).
    o.reactions.slice(0, dialoguesOn ? 3 : 1).forEach((r) => push('npc', nameOf(r.personId), r.personId, r.line));
    o.consequences.filter((c) => c.kind !== 'none').forEach((c) => push('narrator', 'Narrador', null, c.text));
    if (['wait', 'stay-silent', 'ignore', 'continue-activity'].includes(o.actionId)) push('narrator', 'Narrador', null, voice(pick(PASSIVE_WORLD, `${k}:w`), v));
  });
  if (it.intent.declaredOutcome)
    push('mechanic', 'Mestre', null, `Intenção registrada como objetivo, não como resultado: “${clip(it.intent.declaredOutcome, 200)}”. O resultado depende do mundo e das regras.`);

  // Extensão: corta o excesso de linhas narrativas, nunca falas do protagonista nem avisos do mestre.
  let narr = 0;
  const kept = blocks.filter((b) => {
    if (b.speakerKind !== 'narrator') return true;
    narr += 1;
    return narr <= max;
  });
  return { blocks: kept.slice(0, 60), source: 'local', provider: 'local', incomplete: false, regenerations: input.regeneration, issues: [] };
}
