/**
 * ConsequenceManager (etapa 6, §25, §52–§55). Puro. Consequências PROPORCIONAIS: uma piada pode
 * aproximar, irritar, passar despercebida ou render advertência — sem punição automática para
 * forçar comportamento racional e sem recompensa sistemática para imprudência. Muitas ações não
 * têm consequência nenhuma (§55). Consequências futuras ficam registradas (memória da etapa 5); a
 * propagação causal completa é da etapa 8.
 */
import type { OutcomeGrade, ScenePerson, StepOutcome } from '@/services/validation/narrativeSchemas';

type Consequence = StepOutcome['consequences'][number];

export function consequencesOf(actionId: string, grade: OutcomeGrade, reactions: StepOutcome['reactions'], present: ScenePerson[]): Consequence[] {
  const out: Consequence[] = [];
  const by = (kind: StepOutcome['reactions'][number]['reaction']) => reactions.find((r) => r.reaction === kind);
  const name = (id: string) => present.find((p) => p.id === id)?.name ?? 'alguém';
  const warns = by('warns');
  if (warns) out.push({ kind: 'warning', text: `${name(warns.personId)} fez uma advertência.`, future: false });
  const offended = by('offended');
  if (offended) out.push({ kind: 'conflict', text: `${name(offended.personId)} não gostou nada — isso pode gerar atrito depois.`, future: true });
  if ((actionId === 'joke' || actionId === 'perform') && by('laughs') && out.length === 0) out.push({ kind: 'mood', text: 'O clima fica mais leve.', future: false });
  if (actionId === 'deceive' && (grade === 'complete' || grade === 'success' || grade === 'exceptional'))
    out.push({ kind: 'information', text: 'A mentira foi aceita — e mentiras costumam ser lembradas.', future: true });
  if ((actionId === 'deceive' || actionId === 'feign') && (grade === 'failure-with-consequence' || grade === 'severe-failure'))
    out.push({ kind: 'embarrassment', text: 'Ficou evidente que não era verdade.', future: true });
  if (actionId === 'provoke' && (grade === 'severe-failure' || grade === 'failure-with-consequence')) out.push({ kind: 'conflict', text: 'A provocação deixou um clima ruim que pode voltar.', future: true });
  if (actionId === 'help' && by('pleased')) out.push({ kind: 'opportunity', text: 'A ajuda foi bem recebida.', future: false });
  if (actionId === 'ask' && by('refuses')) out.push({ kind: 'refusal', text: 'A pergunta ficou sem resposta.', future: false });
  if (actionId === 'challenge' && by('refuses')) out.push({ kind: 'refusal', text: 'O desafio foi recusado.', future: false });
  if (grade === 'success-at-cost') out.push({ kind: 'embarrassment', text: 'Deu certo, mas com um custo social pequeno.', future: false });
  return out.slice(0, 3);
}

/** Uma ação merece registro de DECISÃO na memória? (proporcionalidade §55, §129) */
export function isMemorableDecision(actionId: string, grade: OutcomeGrade, fromChoice: boolean, consequences: Consequence[]): boolean {
  if (['wait', 'stay-silent', 'ignore', 'continue-activity', 'observe', 'eat', 'rest', 'sleep', 'walk', 'read', 'query', 'say', 'ask', 'interact-object'].includes(actionId) && consequences.length === 0) return false;
  if (grade === 'meta' || grade === 'clarification' || grade === 'blocked') return false;
  if (consequences.some((c) => c.future)) return true;
  return fromChoice ? !['joke', 'perform', 'change-subject'].includes(actionId) || consequences.length > 0 : ['deceive', 'provoke', 'promise', 'challenge', 'persuade', 'negotiate', 'refuse', 'accept', 'help', 'feign', 'leave', 'flee', 'duel'].includes(actionId);
}
