/**
 * ActionValidator (etapa 6, §41–§45). Puro. Decide a VIABILIDADE de cada passo antes da resolução,
 * diferenciando: impossível, difícil, imprudente, proibido no mundo, não implementado, ambíguo.
 * "Ação impossível" nunca é resposta genérica para comportamento inesperado (§41): absurdo
 * comportamental é permitido; só alterações inválidas do mundo são recusadas.
 *
 * Erros técnicos (comando desconhecido, revisão desatualizada) ficam separados de falhas dentro da
 * história (alguém ausente, exaustão, decisão pendente).
 */
import { findAction, type ActionDefinition } from '@/data/narrative/actionCatalog';
import type { Feasibility, IntentStep, NarrativeScene } from '@/services/validation/narrativeSchemas';
import type { NarrativeSubject } from './subject';

export interface ValidationEnv {
  scene: NarrativeScene;
  subject: NarrativeSubject;
  /** Atividade em andamento no calendário (não pode fazer duas coisas ao mesmo tempo). */
  busy: string | null;
  /** Decisão obrigatória aberta no motor temporal. */
  requiredDecision: string | null;
  /** Estado geral de fadiga do protagonista (etapa 3). */
  fatigue: string;
}

export type StepValidation =
  | { ok: true; def: ActionDefinition; feasibility: Feasibility; note: string }
  | { ok: false; technical: boolean; def: ActionDefinition | null; feasibility: Feasibility; reason: string };

const TIME_ACTIONS = new Set(['time-activity', 'time-advance', 'scene']);
const TRAINING = new Set(['study', 'practice', 'review', 'project-work', 'meditate']);

export function validateStep(step: IntentStep, env: ValidationEnv): StepValidation {
  const def = findAction(step.actionId);
  if (!def) return { ok: false, technical: true, def: null, feasibility: 'impossible', reason: `Ação desconhecida (${step.actionId.slice(0, 40)}): fora do catálogo.` };
  if (def.resolution === 'impossible') return { ok: false, technical: false, def, feasibility: 'impossible', reason: 'Declarar um fato não altera o mundo.' };

  // Alvos: só pessoas realmente presentes; ninguém é inventado (§38, §60).
  const presentIds = new Set(env.scene.present.map((p) => p.id));
  const missing = step.targetIds.filter((id) => !presentIds.has(id));
  if (missing.length > 0) return { ok: false, technical: false, def, feasibility: 'needs-clarification', reason: 'Essa pessoa não está na cena.' };
  if (step.condition?.kind === 'person-present' && !step.condition.personId)
    return { ok: false, technical: false, def, feasibility: 'needs-clarification', reason: `${step.condition.personName} não está aqui agora.` };
  if (def.needsTarget && step.targetIds.length === 0) return { ok: false, technical: false, def, feasibility: 'needs-clarification', reason: env.scene.present.length === 0 ? 'Não há ninguém por perto para isso.' : 'Com quem?' };

  // Tempo: não dá para fazer duas atividades ao mesmo tempo nem passar por cima de decisão obrigatória.
  if (TIME_ACTIONS.has(def.resolution) || def.minutes >= 30) {
    if (env.busy) return { ok: false, technical: false, def, feasibility: 'forbidden-in-world', reason: `O personagem está ocupado: ${env.busy}.` };
    if (env.requiredDecision) return { ok: false, technical: false, def, feasibility: 'forbidden-in-world', reason: `Há uma decisão pendente: ${env.requiredDecision}` };
  }
  if (env.scene.pendingDecision?.critical && (def.resolution === 'time-advance' || def.resolution === 'scene'))
    return { ok: false, technical: false, def, feasibility: 'forbidden-in-world', reason: `Decisão pendente nesta cena: ${env.scene.pendingDecision.prompt} Resolva-a ou ignore-a explicitamente.` };
  if (TRAINING.has(def.id) && env.fatigue === 'exhausted') return { ok: false, technical: false, def, feasibility: 'forbidden-in-world', reason: 'Exaustão: o corpo e a mente não aguentam treinar ou estudar agora (é preciso descansar).' };

  if (def.resolution === 'unsupported') return { ok: true, def, feasibility: 'not-implemented', note: `A parte mecânica depende da etapa ${def.futureStage ?? '?'}.` };
  const risky = step.tags.includes('risky') || def.tags.includes('risky');
  return { ok: true, def, feasibility: risky ? 'reckless' : 'possible', note: '' };
}
