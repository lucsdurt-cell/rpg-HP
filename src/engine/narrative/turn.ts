/**
 * NarrativeEngine — um TURNO do ciclo principal (etapa 6, §7, §109). Puro e determinístico:
 *
 *   recuperar estado → interpretar → validar → pré-requisitos → custos/duração → resolver pelo
 *   motor (`narrative-resolve`, tempo pelo motor temporal, memória por `executeMemoryCommand`) →
 *   confirmar → consequências → narrar (local) → registrar → preparar a próxima situação.
 *
 * O resultado é uma campanha nova + registros de memória para gravar NUMA transação, com o id da
 * ação como `operationId` (reenvio = nada duplicado, §111). A narração pode ser trocada depois (IA
 * ou regeneração) sem tocar no resultado mecânico (§88–§89).
 */
import { findAction, type ActionDefinition } from '@/data/narrative/actionCatalog';
import { ActionTiming, NARRATIVE_RULES_VERSION, NarrativeWindows } from '@/data/rules/narrativeRules';
import { executeCommand } from '@/engine/mechanics/commands';
import { campaignContext, engineCharacterFromCampaign } from '@/engine/mechanics/factory';
import { resolveHistoricalChoice } from '@/engine/history/narrative';
import { overallFatigueState } from '@/engine/mechanics/vitals';
import { attributeView } from '@/engine/mechanics/attributes';
import { executeMemoryCommand } from '@/engine/memory/commands';
import type { EntryInput } from '@/engine/memory/records';
import { busyWith, openRequiredDecision, occupyWith } from '@/engine/time/advance';
import { simFromCampaign, applySim } from '@/engine/time/campaignTime';
import { executeTimeCommand } from '@/engine/time/commands';
import { normalizeText } from '@/engine/memory/normalize';
import { ATTRIBUTE_INFO } from '@/data/creation/options';
import { ATTRIBUTE_IDS } from '@/types/creationEnums';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { ChapterBody } from '@/services/validation/memorySchemas';
import type { TimeAdvanceRequest } from '@/services/validation/timeSchemas';
import {
  narrativePrefsSchema,
  parsedIntentSchema,
  type DialogueBlock,
  type InputMode,
  type Interaction,
  type IntentStep,
  type NarrativeState,
  type ParsedIntent,
  type SceneChoice,
  type StepOutcome,
} from '@/services/validation/narrativeSchemas';
import { appendBody, appendReading, readingFrom } from './chapters';
import { resolveSorting } from './decisions';
import { naturalAdvance } from './timeCommands';
import { resolveSchoolAction, schoolActionOf } from '@/engine/school/intent';
import { consequencesOf, isMemorableDecision } from './consequences';
import { applySceneSocial, resolveSocialChoice } from '@/engine/npc/narrative';
import { npcReactions } from './dialogue';
import { interpretLocal } from './interpreter';
import { narrateLocal } from './narrator';
import { mechanicalReport } from './report';
import { planResolution } from './resolver';
import { placeDetails, placeFromText, sceneChoices } from './scenes';
import { appendInteraction, openScene, regenerateChoices, rememberProcessed } from './state';
import { narrativeSubject, type NarrativeSubject } from './subject';
import { clip, pick } from './text';
import { validateStep } from './validator';
import { completeChapter } from './chapters';
import { checkNarration, mergeWithEngineNotices } from './consistency';
import type { AiNarration } from '@/services/validation/aiSchemas';

export interface TurnInput {
  /** Id único da ação (gerado uma vez na interface; reenvios usam o mesmo id). */
  id: string;
  mode: InputMode;
  text: string;
  choiceId: string | null;
  /** Interpretação proposta por um provedor (IA), validada aqui. `null` = interpretação local. */
  proposedIntent?: unknown;
  stateRevision: number;
}

export type TurnFollowUp = { kind: 'advance'; request: Omit<TimeAdvanceRequest, 'operationId'> } | null;

export type TurnResult =
  | { ok: true; campaign: CampaignRecord; interaction: Interaction; entries: EntryInput[]; followUp: TurnFollowUp }
  | { ok: false; code: string; message: string };

const ACTIVITY_FOR: Record<string, { activityId: string; category: 'training' | 'personal' | 'study' | 'social' | 'travel' }> = {
  social: { activityId: 'conversation', category: 'social' },
  idle: { activityId: 'free-time', category: 'personal' },
  study: { activityId: 'problem-solving', category: 'study' },
  travel: { activityId: 'travel', category: 'travel' },
};
const SOCIAL = new Set(['say', 'ask', 'persuade', 'negotiate', 'deceive', 'joke', 'provoke', 'apologize', 'help', 'refuse', 'accept', 'change-subject', 'promise', 'challenge', 'trade', 'quidditch', 'duel']);

function activityOf(def: ActionDefinition) {
  if (def.activityId) return { activityId: def.activityId, category: def.id === 'study' || def.id === 'review' || def.id === 'project-work' ? ('study' as const) : def.id === 'practice' || def.id === 'meditate' ? ('training' as const) : ('personal' as const) };
  if (def.id === 'investigate') return ACTIVITY_FOR.study!;
  if (def.id === 'move' || def.id === 'flee' || def.id === 'leave') return ACTIVITY_FOR.travel!;
  if (SOCIAL.has(def.id)) return ACTIVITY_FOR.social!;
  return ACTIVITY_FOR.idle!;
}

function intentFromChoice(c: SceneChoice): ParsedIntent {
  return {
    mode: 'action',
    steps: [{ actionId: c.actionId, approach: c.approach, text: c.text, targetIds: c.targetIds, quote: c.quote, minutes: c.estimatedMinutes, tags: c.tags, condition: null, otherwise: false }],
    declaredOutcome: '',
    masterRequest: null,
    clarification: '',
    confidence: 1,
    interpreter: 'choice',
  };
}

function blank(def: ActionDefinition | null, step: IntentStep | undefined, grade: StepOutcome['grade'], summary: string, reason = ''): StepOutcome {
  return {
    actionId: def?.id ?? step?.actionId ?? 'improvise',
    approach: def?.approach ?? step?.approach ?? 'experiment',
    grade,
    feasibility: grade === 'impossible' ? 'impossible' : grade === 'blocked' ? 'forbidden-in-world' : grade === 'clarification' ? 'needs-clarification' : 'possible',
    summary: clip(summary, 400),
    reason: clip(reason, 300),
    check: null,
    minutes: 0,
    report: [],
    reactions: [],
    consequences: [],
    skipped: false,
  };
}

/** Pede ao motor o teste/sorteios e devolve a campanha com o gerador avançado. */
function engineResolve(c: CampaignRecord, opId: string, req: ReturnType<typeof planResolution>) {
  const res = executeCommand(engineCharacterFromCampaign(c), { type: 'narrative-resolve', operationId: opId, check: req.check, rolls: req.rolls }, campaignContext(c), 'engine');
  if (!res.ok) return { ok: false as const, message: res.message };
  const r = res.result as { check: StepOutcome['check']; grade: StepOutcome['grade'] | null; rolls: number[] };
  return { ok: true as const, campaign: { ...c, state: { ...c.state, mechanics: res.mechanics } }, check: r.check, grade: r.grade, rolls: r.rolls };
}

/** Passa o tempo pelo motor temporal com uma atividade real (efeitos pelo `time-block`). */
function spendTime(c: CampaignRecord, minutes: number, def: ActionDefinition, label: string): CampaignRecord {
  if (minutes <= 0) return c;
  const a = activityOf(def);
  const sim = occupyWith(simFromCampaign(c), Math.max(ActionTiming.minimumMinutes, minutes), a.activityId, a.category, label);
  return applySim(c, sim.time, sim.char.mechanics);
}

function conditionHolds(step: IntentStep, s: NarrativeState): boolean {
  if (!step.condition) return true;
  const p = step.condition.personId ? s.scene?.present.find((x) => x.id === step.condition?.personId) : null;
  // Sem dados de disponibilidade: só quem está presente conta como disponível (nunca inventado, §38).
  const holds = !!p && p.available !== false;
  return step.condition.negate ? !holds : holds;
}

function queryInfo(c: CampaignRecord, text: string): string[] {
  const n = normalizeText(text);
  const ch = engineCharacterFromCampaign(c);
  if (/agenda|compromisso/.test(n)) {
    const now = c.state.time.clock.now;
    const next = c.state.time.appointments.filter((a) => a.start >= now && (a.status === 'planned' || a.status === 'confirmed')).slice(0, 5);
    return next.length ? next.map((a) => `Compromisso: ${a.title}`) : ['Nenhum compromisso futuro na agenda.'];
  }
  if (/projeto/.test(n)) return c.state.time.projects.length ? c.state.time.projects.slice(0, 8).map((p) => `Projeto: ${p.name} — ${p.status}`) : ['Nenhum projeto registrado.'];
  if (/rotina/.test(n)) return c.state.time.routines.slice(0, 10).map((r) => `Rotina: ${r.name} — ${r.status}`);
  if (/energia|fadiga/.test(n)) {
    const f = ch.mechanics.vitals.fatigue;
    return [`Energia: ${(ch.mechanics.vitals.energyCenti / 100).toLocaleString('pt-BR')} PM.`, `Fadiga física ${(f.physical / 100).toFixed(1)}, mental ${(f.mental / 100).toFixed(1)}, mágica ${(f.magical / 100).toFixed(1)}.`];
  }
  return ATTRIBUTE_IDS.map((id) => `${ATTRIBUTE_INFO[id].label}: ${Math.floor(attributeView(ch, id).effective)}`);
}

function findByName<T extends { id: string; name: string }>(list: T[], text: string): T | null {
  const n = normalizeText(text);
  return list.find((x) => normalizeText(x.name).split(/\s+/).filter((w) => w.length >= 4).some((w) => n.includes(w))) ?? null;
}

/** Destino de "ir embora": casa (se mora com a família), sala comunal no período letivo ou a rua. */
export function leaveDestination(s: NarrativeSubject, currentPlace: string): string {
  if (s.inSchoolTerm && currentPlace !== 'common-room') return 'common-room';
  if (s.livesWithFamily && !currentPlace.startsWith('home')) return 'home-living';
  return currentPlace === 'street' ? 'home-living' : 'street';
}


function main0(outcomes: StepOutcome[]): StepOutcome | null {
  return outcomes.find((o) => !o.skipped && o.grade !== 'meta' && o.grade !== 'clarification') ?? null;
}

/** Blocos de leitura de uma interação: o que o jogador fez/disse + a narração (sem a mecânica). */
export function interactionReading(it: Interaction, sceneId: string) {
  const said = it.choiceText || it.originalText;
  const player = said ? [{ id: `${it.id}-rp`, kind: 'player' as const, speakerId: null, speaker: '', text: clip(said, 1000), at: it.at, sceneId }] : [];
  return [...player, ...readingFrom(it.narration?.blocks ?? [], it.endAt, sceneId, it.id)];
}

/** Troca os blocos de leitura de uma interação (texto regenerado ou reescrito pela IA). */
function replaceReading(st: NarrativeState, it: Interaction, sceneId: string): NarrativeState {
  const prefix = `${it.id}-r`;
  const idx = st.reading.findIndex((b) => b.id.startsWith(prefix));
  const fresh = interactionReading(it, sceneId);
  if (idx < 0) return st;
  const rest = st.reading.filter((b) => !b.id.startsWith(prefix));
  return { ...st, reading: [...rest.slice(0, idx), ...fresh, ...rest.slice(idx)].slice(-NarrativeWindows.reading) };
}

/** Resolve um turno inteiro. Nunca altera a campanha recebida. */
export function runTurn(campaign: CampaignRecord, input: TurnInput): TurnResult {
  const st0 = campaign.state.narrative;
  if (!st0 || !st0.scene) return { ok: false, code: 'no-scene', message: 'A narrativa ainda não começou.' };
  if (st0.processed.includes(input.id)) return { ok: false, code: 'duplicate', message: 'Esta ação já foi processada (nada foi repetido).' };
  if (input.stateRevision !== st0.scene.refs.stateRevision && input.stateRevision < st0.scene.refs.stateRevision)
    return { ok: false, code: 'stale', message: 'A cena mudou desde que a ação foi escrita. Recarregue a cena (seu texto foi preservado).' };
  const scene0 = st0.scene;
  const subject = narrativeSubject(campaign);
  const now0 = campaign.state.time.clock.now;
  const choice = input.choiceId ? (scene0.choices.find((c) => c.id === input.choiceId) ?? null) : null;
  if (input.choiceId && !choice) return { ok: false, code: 'unknown-choice', message: 'Essa escolha não existe mais nesta cena.' };
  if (choice && !choice.available) return { ok: false, code: 'unavailable', message: choice.unavailableReason || 'Escolha indisponível.' };

  // 1. Interpretação (escolha → estruturada; texto → provedor validado ou local).
  let intent: ParsedIntent;
  if (choice) intent = intentFromChoice(choice);
  else if (input.proposedIntent !== undefined) {
    const p = parsedIntentSchema.safeParse(input.proposedIntent);
    if (!p.success) return { ok: false, code: 'invalid-intent', message: 'A interpretação proposta pelo provedor é inválida e foi descartada.' };
    if (p.data.steps.some((s) => !findAction(s.actionId))) return { ok: false, code: 'unknown-action', message: 'O provedor propôs uma ação fora do catálogo; nada foi executado.' };
    intent = { ...p.data, interpreter: 'ai' };
  } else {
    const dt = now0 % 1440;
    intent = interpretLocal(input.text, input.mode, { present: scene0.present, minuteOfDay: dt, hasLastOutcome: !!st0.lastOutcome });
  }

  let c: CampaignRecord = campaign;
  let st: NarrativeState = st0;
  const entries: EntryInput[] = [];
  const outcomes: StepOutcome[] = [];
  let followUp: TurnFollowUp = null;
  let newScene: { placeId?: string; custom?: string } | null = null;
  /** Narração própria de um ponto de decisão da história (ex.: a Seleção). */
  let decisionBlocks: DialogueBlock[] | null = null;
  let resolvedDecision = false;
  const pending = scene0.pendingDecision;
  const schoolAct = !choice && intent.mode === 'action' && !pending ? schoolActionOf(campaign, input.text) : null;

  // 2. Instruções ao mestre (§92): não passam o tempo, não são falas.
  if (intent.mode === 'master') {
    const mr = intent.masterRequest;
    if (mr?.kind === 'prefs') {
      const patch = narrativePrefsSchema.partial().safeParse(mr.patch);
      if (patch.success) {
        st = { ...st, prefs: { ...st.prefs, ...patch.data } };
        outcomes.push(blank(null, undefined, 'meta', 'Preferência narrativa ajustada. Os acontecimentos anteriores não foram reescritos.'));
      } else outcomes.push(blank(null, undefined, 'meta', 'Não entendi qual preferência ajustar. Use Configurações → Narrativa.'));
    } else if (mr?.kind === 'show-attributes') {
      outcomes.push({ ...blank(null, undefined, 'meta', 'Atributos efetivos atuais (do motor):'), report: queryInfo(c, 'atributos') });
    } else if (mr?.kind === 'summarize-chapter') {
      const lines = st.pastScenes.filter((s) => s.chapterId === st.chapter?.id).map((s) => `${s.title}: ${s.summary}`);
      outcomes.push({ ...blank(null, undefined, 'meta', `Resumo do capítulo ${st.chapter?.number ?? ''} até aqui (registros confirmados):`), report: lines.length ? lines.slice(-8) : ['Só a cena atual até agora.'] });
    } else if (mr?.kind === 'explain-last') {
      const lo = st.lastOutcome;
      const last = scene0.interactions.at(-1)?.outcomes.find((o) => o.check);
      outcomes.push({
        ...blank(null, undefined, 'meta', lo ? `Último resultado: ${lo.summary}` : 'Ainda não há resultado para explicar.'),
        report: last?.check ? [`Teste: ${last.check.label}; dificuldade ${last.check.difficulty}; chance ${Math.round(last.check.chance * 100)} %; sorteio ${Math.round(last.check.roll * 100)}.`, ...last.check.modifiers.map((m) => `Modificador: ${m.label} (${m.value > 0 ? '+' : ''}${Math.round(m.value * 100)} p.p.)`)] : [],
      });
    } else if (mr?.kind === 'other-options') {
      st = regenerateChoices(st, subject.scenarioId);
      outcomes.push(blank(null, undefined, 'meta', 'Novas sugestões geradas. Nada aconteceu no mundo e o tempo não passou.'));
    } else if (mr?.kind === 'correction') {
      outcomes.push(blank(null, undefined, 'meta', 'Correção anotada. O mestre não altera registros confirmados só por uma afirmação: confira Diário e Memórias; erros de texto podem ser corrigidos regenerando a descrição.'));
    } else {
      outcomes.push(blank(null, undefined, 'meta', 'Instrução ao mestre não reconhecida no modo local. Ajuste preferências em Configurações → Narrativa.'));
    }
  } else if (pending?.kind === 'sorting') {
    // A Seleção: o jogador decide o que pede; o motor decide a casa (uma única vez, permanente).
    const r = resolveSorting(c, scene0, { opId: `${input.id}:sort`, choice, text: input.text, voice: { ...subject.voice, perspective: st.prefs.perspective } });
    if ('error' in r) return { ok: false, code: 'refused', message: r.error };
    c = r.campaign;
    outcomes.push(r.outcome);
    entries.push(...r.entries);
    decisionBlocks = r.blocks;
    resolvedDecision = true;
    st = { ...st, flags: [...new Set([...st.flags, 'sorted', `house:${r.house}`])].slice(-NarrativeWindows.flags) };
  } else if (pending?.kind === 'historical' && choice && pending.choiceIds.includes(choice.id)) {
    // Oportunidade histórica (etapa 8): agir passa pela linha temporal (teste pelo motor); deixar passar só adia.
    const act = choice.id.endsWith('-act');
    const r = resolveHistoricalChoice(c, pending.beatId, act, `${input.id}:hist`);
    if ('error' in r) return { ok: false, code: 'refused', message: r.error };
    c = r.campaign;
    const summary = act ? r.text || (r.success ? 'Você faz o que tinha decidido.' : 'Não sai como você esperava.') : 'Você deixa isso para lá, por enquanto. O mundo segue o próprio curso.';
    const grade: StepOutcome['grade'] = !act ? 'automatic' : r.success ? 'success' : 'failure';
    outcomes.push({ ...blank(null, undefined, grade, summary), actionId: act ? 'observe' : 'wait', approach: choice.approach, report: r.check ? [`Teste: ${r.check.label}; dificuldade ${r.check.difficulty}; chance ${Math.round(r.check.chance * 100)} %; sorteio ${Math.round(r.check.roll * 100)}.`] : [] });
    decisionBlocks = [{ id: `${input.id}-h0`, speakerKind: 'narrator', speakerId: null, speaker: 'Narrador', text: summary }];
    resolvedDecision = true;
  } else if (pending?.kind === 'social' && choice && pending.choiceIds.includes(choice.id)) {
    // Iniciativa de um NPC (etapa 9): a reação vem da personalidade e da relação, pelo comando social.
    const accept = choice.id.endsWith('-accept');
    const r = resolveSocialChoice(c, pending.beatId, accept, `${input.id}:soc`);
    if ('error' in r) return { ok: false, code: 'refused', message: r.error };
    c = r.campaign;
    const summary = r.text;
    outcomes.push({ ...blank(null, undefined, 'automatic', summary), actionId: accept ? 'accept' : 'refuse', approach: choice.approach });
    decisionBlocks = [{ id: `${input.id}-s0`, speakerKind: 'narrator', speakerId: null, speaker: 'Narrador', text: summary }];
    resolvedDecision = true;
  } else if (schoolAct) {
    // Pedido escolar reconhecido (etapa 10, §239): resolvido pelos motores escolar e temporal.
    const r = resolveSchoolAction(c, schoolAct, input.id);
    c = r.campaign;
    followUp = r.followUp;
    const def = findAction(r.actionId) ?? null;
    outcomes.push({ ...blank(def, intent.steps[0], r.grade, r.summary, r.grade === 'automatic' ? '' : r.summary), minutes: r.minutes, report: r.report });
  } else if (intent.steps.length === 0) {
    outcomes.push(blank(null, undefined, 'clarification', intent.clarification || 'Ação não interpretada.', intent.clarification));
  } else {
    // 3. Passos em ordem; uma interrupção relevante impede os seguintes (§37).
    let halted = false;
    let observedOk = false;
    for (let i = 0; i < intent.steps.length; i++) {
      const step = intent.steps[i] as IntentStep;
      const holds = conditionHolds(step, st);
      if (halted || (step.condition && (step.otherwise ? holds : !holds))) {
        outcomes.push({ ...blank(findAction(step.actionId) ?? null, step, 'automatic', halted ? 'Não executado: o passo anterior foi interrompido.' : step.otherwise ? 'Caminho alternativo não aplicável.' : `${step.condition?.personName ?? 'A pessoa'} não está disponível aqui.`), skipped: true });
        continue;
      }
      const sceneNow = st.scene ?? scene0;
      const simNow = simFromCampaign(c);
      const env = { scene: sceneNow, subject, busy: busyWith(simNow), requiredDecision: openRequiredDecision(simNow.time)?.prompt ?? null, fatigue: overallFatigueState(c.state.mechanics) };
      const v = validateStep(step, env);
      if (!v.ok) {
        outcomes.push(blank(v.def, step, v.feasibility === 'impossible' ? 'impossible' : v.feasibility === 'needs-clarification' ? 'clarification' : 'blocked', v.reason, v.reason));
        if (v.technical) return { ok: false, code: 'invalid-action', message: v.reason };
        halted = true;
        continue;
      }
      const def = v.def;
      const opId = `${input.id}:s${i}`;
      const mechBefore = c.state.mechanics;
      let minutes = step.minutes ?? def.minutes;
      let grade: StepOutcome['grade'] = def.resolution === 'unsupported' ? 'unsupported' : 'automatic';
      let check: StepOutcome['check'] = null;
      let rolls: number[] = [];
      let summary = '';
      const extraReport: string[] = [];

      if (def.resolution === 'check' || def.resolution === 'automatic' || def.resolution === 'unsupported' || def.resolution === 'memory') {
        const req = planResolution(step, def, sceneNow, { observedOk });
        const r = engineResolve(c, opId, def.resolution === 'unsupported' || def.resolution === 'memory' ? { ...req, check: null } : req);
        if (!r.ok) return { ok: false, code: 'engine', message: r.message };
        c = r.campaign;
        check = r.check;
        rolls = r.rolls;
        if (r.grade) grade = r.grade;
      }
      if (def.resolution === 'memory') {
        const target = step.targetIds[0] ?? null;
        const cmd =
          def.id === 'promise'
            ? { type: 'record-promise', operationId: opId, at: c.state.time.clock.now, authorId: subject.protagonistId, recipientId: target ?? subject.protagonistId, content: clip(step.quote || step.text, 600), context: clip(`Cena: ${sceneNow.title} (${sceneNow.location})`, 600), conditions: '', deadline: null, witnesses: sceneNow.present.map((p) => p.id).filter((id) => id !== target).slice(0, 40) }
            : { type: 'create-note', operationId: opId, at: c.state.time.clock.now, title: clip(`Diário — ${sceneNow.title}`, 200), body: clip(step.quote || step.text, 20_000), entryKind: 'character-note' };
        const mr = executeMemoryCommand(cmd, { campaignId: c.id, protagonistId: subject.protagonistId, now: c.state.time.clock.now, existing: null }, 'player');
        if (!mr.ok) {
          outcomes.push(blank(def, step, 'blocked', mr.message, mr.message));
          halted = true;
          continue;
        }
        entries.push(...mr.create);
        summary = def.id === 'promise' ? 'Promessa registrada: ela será lembrada até ser cumprida, quebrada ou cancelada.' : 'Nota registrada no diário do personagem.';
      }
      if (def.resolution === 'time-command') {
        const isRoutine = def.id === 'routine-status';
        const list: { id: string; name: string; status: string }[] = isRoutine ? c.state.time.routines.map((r) => ({ id: r.id, name: r.name, status: r.status })) : c.state.time.projects.map((p) => ({ id: p.id, name: p.name, status: p.status }));
        const item = findByName(list, step.text);
        const n = normalizeText(step.text);
        const to = /retom/.test(n) ? 'active' : 'paused';
        if (!item) {
          outcomes.push(blank(def, step, 'clarification', `Qual ${isRoutine ? 'rotina' : 'projeto'}? Cite o nome como aparece na página de ${isRoutine ? 'Rotinas' : 'Projetos'}.`));
          halted = true;
          continue;
        }
        const tc = isRoutine
          ? { type: 'set-routine-status', operationId: opId, routineId: item.id, status: to, reason: 'Pedido na narrativa' }
          : { type: 'set-project-status', operationId: opId, projectId: item.id, status: to, reason: 'Pedido na narrativa' };
        const tr = executeTimeCommand(c.state.time, tc, 'player');
        if (!tr.ok) {
          outcomes.push(blank(def, step, 'blocked', tr.message, tr.message));
          halted = true;
          continue;
        }
        c = { ...c, state: { ...c.state, time: tr.time } };
        summary = `${isRoutine ? 'Rotina' : 'Projeto'} “${item.name}”: ${to === 'active' ? 'retomado(a)' : 'pausado(a)'} pelo motor temporal.`;
        minutes = 0;
      }
      if (def.resolution === 'time-advance') {
        const nat = naturalAdvance(step.text, c.state.time.clock.now);
        const req = nat ? { target: nat.target, policy: nat.policy, stopOn: nat.stopOn, keepRoutines: nat.keepRoutines, report: nat.report } : null;
        if (!req) {
          outcomes.push(blank(def, step, 'clarification', 'Até quando? Ex.: "pular para amanhã", "avançar 2 semanas", "pule para a próxima semana", "avance até as férias", "até o final do semestre mantendo minhas rotinas".'));
          halted = true;
          continue;
        }
        followUp = { kind: 'advance', request: req };
        outcomes.push({ ...blank(def, step, 'automatic', `Avanço do tempo ${nat?.label ?? ''} pedido ao motor temporal (${req.keepRoutines ? 'mantendo as rotinas' : 'sem as rotinas não básicas'}; interrupções e relatório reais).`.replace(/\s+/g, ' ')), minutes: 0 });
        halted = true; // o restante só depois do avanço
        continue;
      }
      if (def.resolution === 'meta') {
        outcomes.push({ ...blank(def, step, 'meta', 'Consulta (o tempo não passou):'), report: queryInfo(c, step.text) });
        continue;
      }
      if (def.resolution === 'scene') {
        const n = normalizeText(step.text);
        const place = def.id === 'move' ? placeFromText(n, subject) : null;
        const custom = def.id === 'move' && !place ? clip(step.text.replace(/^.*?\b(ate|até|para|pra)\b\s*/i, '').replace(/[.!]+$/, ''), 120) : '';
        newScene = def.id === 'leave' ? { placeId: leaveDestination(subject, sceneNow.placeId) } : place ? { placeId: place.id } : { custom: custom || 'Outro lugar' };
        minutes = step.minutes ?? (def.id === 'move' ? ActionTiming.conversation + 5 : ActionTiming.speech);
        summary = def.id === 'leave' ? 'Saída da cena.' : `Deslocamento para ${place?.label ?? custom}.`;
      }

      // Duração pelo motor temporal (nunca alterando datas só no texto, §76).
      if (def.resolution === 'time-activity') minutes = Math.max(ActionTiming.minimumMinutes, Math.min(ActionTiming.maxCustomMinutes, minutes));
      if (minutes > 0) c = spendTime(c, minutes, def, clip(`${def.label}: ${step.text}`, 100));
      const report = [...mechanicalReport(mechBefore, c.state.mechanics, minutes), ...extraReport];
      if (check) report.unshift(`Teste: ${check.label} — chance ${Math.round(check.chance * 100)} %.`);
      const reactions = npcReactions(def.id, grade, sceneNow.present, step.targetIds, rolls, `${input.id}:${i}`);
      // Vida social (etapa 9): ações dirigidas a NPCs da biblioteca mudam a relação pelo comando social.
      c = applySceneSocial(c, def.id, step.targetIds, opId, ['exceptional', 'complete', 'success', 'partial', 'success-at-cost'].includes(grade));
      const consequences = consequencesOf(def.id, grade, reactions, sceneNow.present);
      if ((def.id === 'observe' || def.id === 'investigate') && ['exceptional', 'complete', 'success'].includes(grade)) observedOk = true;
      if (!summary)
        summary =
          grade === 'unsupported'
            ? `${def.label}: tentativa narrada; o sistema completo depende da etapa ${def.futureStage}.`
            : grade === 'automatic'
              ? `${def.label}.`
              : `${def.label}: ${grade === 'exceptional' || grade === 'complete' || grade === 'success' ? 'deu certo' : grade === 'partial' || grade === 'success-at-cost' ? 'deu certo em parte' : grade === 'inconclusive' ? 'sem resultado claro' : 'não deu certo'}.`;
      outcomes.push({ actionId: def.id, approach: step.approach, grade, feasibility: v.feasibility, summary: clip(summary, 400), reason: v.note, check, minutes, report, reactions, consequences, skipped: false });
    }
  }

  // 4. Interação confirmada + narração local (a IA pode substituir só o texto depois).
  const endAt = c.state.time.clock.now;
  const status: Interaction['status'] = outcomes.some((o) => o.grade === 'clarification') && outcomes.every((o) => o.grade === 'clarification' || o.skipped) ? 'awaiting-clarification' : 'narrated';
  const interaction: Interaction = {
    id: input.id,
    at: now0,
    endAt,
    mode: input.mode,
    originalText: choice ? '' : clip(input.text, 1000),
    choiceId: choice?.id ?? null,
    choiceText: choice?.text ?? '',
    intent,
    status,
    outcomes,
    narration: null,
    memoryIds: [],
    stateRevision: input.stateRevision,
  };
  const detailFor = (i: number) => pick(placeDetails(scene0.placeId).length ? placeDetails(scene0.placeId) : ['nada fora do comum.'], `${input.id}:d${i}`);
  interaction.narration = decisionBlocks
    ? { blocks: decisionBlocks, source: 'local', provider: 'local', incomplete: false, regenerations: 0, issues: [] }
    : narrateLocal({ interaction, scene: scene0, voice: { ...subject.voice, perspective: st.prefs.perspective }, prefs: st.prefs, protagonistId: subject.protagonistId, regeneration: 0, detailFor });
  // Decisão comum (7.2 §8): qualquer ação real responde a ela; consultas e dúvidas não.
  if (pending?.kind === 'meaningful' && main0(outcomes) && intent.mode !== 'master') resolvedDecision = true;
  // Ação livre diante de uma iniciativa social = não aceitar (sem punição: é só uma oportunidade).
  if (pending?.kind === 'social' && !resolvedDecision && main0(outcomes) && intent.mode !== 'master') {
    const r = resolveSocialChoice(c, pending.beatId, false, `${input.id}:soc`);
    if (!('error' in r)) c = r.campaign;
    resolvedDecision = true;
  }
  // Ação livre diante de uma oportunidade histórica = deixar passar (volta mais tarde, se ainda valer).
  if (pending?.kind === 'historical' && !resolvedDecision && main0(outcomes) && intent.mode !== 'master') {
    const r = resolveHistoricalChoice(c, pending.beatId, false, `${input.id}:hist`);
    if (!('error' in r)) c = r.campaign;
    resolvedDecision = true;
  }

  // 5. Memória proporcional: decisões e consequências futuras relevantes (§129, §140).
  const main = main0(outcomes);
  const memIds: string[] = entries.map((e) => e.id);
  if (main && intent.mode !== 'master' && pending?.kind !== 'sorting' && (isMemorableDecision(main.actionId, main.grade, !!choice, main.consequences) || (resolvedDecision && (pending?.kind === 'meaningful' || pending?.kind === 'historical')))) {
    const dec = executeMemoryCommand(
      {
        type: 'record-decision', operationId: `${input.id}:dec`, at: now0, title: clip(choice?.text || input.text || main.summary, 200), situation: clip(pending?.prompt ?? scene0.situation, 1000),
        participants: [subject.protagonistId, ...scene0.present.map((p) => p.id)].slice(0, 40),
        options: scene0.choices.slice(0, 12).map((o) => ({ id: o.id, label: clip(o.text, 200), available: o.available })), choiceId: choice?.id ?? null,
        customAction: choice ? '' : clip(input.text, 1000), result: clip(outcomes.map((o) => o.summary).join(' '), 1000), immediate: main.consequences.filter((x) => !x.future).map((x) => clip(x.text, 300)),
        importance: resolvedDecision || main.consequences.some((x) => x.future) ? 'relevant' : 'common', location: clip(scene0.location, 120), entities: [subject.protagonistId, ...main.reactions.map((r) => r.personId)],
      },
      { campaignId: c.id, protagonistId: subject.protagonistId, now: endAt, existing: null },
      'engine',
    );
    if (dec.ok) {
      entries.push(...dec.create);
      memIds.push(...dec.create.map((e) => e.id));
      const decId = dec.create[0]?.id ?? null;
      main.consequences.filter((x) => x.future).forEach((x, k) => {
        const cq = executeMemoryCommand(
          { type: 'record-consequence', operationId: `${input.id}:cq${k}`, at: endAt, title: clip(x.text, 200), text: clip(x.text, 2000), decisionId: decId, consequenceKind: 'future', condition: '', dueAt: null, knownToProtagonist: true, entities: main.reactions.map((r) => r.personId) },
          { campaignId: c.id, protagonistId: subject.protagonistId, now: endAt, existing: null },
          'engine',
        );
        if (cq.ok) {
          entries.push(...cq.create);
          memIds.push(...cq.create.map((e) => e.id));
        }
      });
    }
  }
  interaction.memoryIds = memIds.slice(0, 20);

  // 6. Estado narrativo: interação, corpo do capítulo, próxima situação.
  const scene = appendInteraction(st.scene ?? scene0, interaction);
  const lines = [choice ? `▸ ${choice.text}` : `▸ ${clip(input.text, 500)}`, ...(interaction.narration?.blocks.map((b) => (b.speakerKind === 'npc' || b.speakerKind === 'protagonist' ? `${b.speaker}: ${b.text}` : b.text)) ?? [])];
  const decisions = memIds.filter((id) => id.startsWith('dec:'));
  const stillPending = pending && !resolvedDecision ? pending : null;
  st = {
    ...st,
    scene: {
      ...scene,
      // Enquanto a decisão estiver pendente, as opções dela continuam as mesmas.
      choices: stillPending ? scene.choices : sceneChoices({ ...scene, choiceBatch: 0 }, null, st.prefs, 0, subject.scenarioId),
      pendingDecision: stillPending,
      choiceBatch: 0,
      refs: { stateRevision: input.stateRevision + 1, clockAt: endAt },
    },
    chapter: st.chapter ? appendBody({ ...st.chapter, decisions: [...st.chapter.decisions, ...decisions].slice(-60) }, lines) : st.chapter,
    lastOutcome: main ? { interactionId: input.id, grade: main.grade, summary: main.summary } : st.lastOutcome,
    usage: { ...st.usage, localTurns: st.usage.localTurns + 1 },
    rulesVersion: NARRATIVE_RULES_VERSION,
  };
  st = appendReading(st, interactionReading(interaction, scene.id));
  if (newScene) st = openScene(st, { ...narrativeSubject({ ...c, state: { ...c.state, narrative: st } }) }, { reason: 'move', stateRevision: input.stateRevision + 1, placeId: newScene.placeId, customLocation: newScene.custom });
  st = rememberProcessed(st, input.id);
  if (st.processed.length > NarrativeWindows.processed) st = { ...st, processed: st.processed.slice(-NarrativeWindows.processed) };
  return { ok: true, campaign: { ...c, updatedAt: new Date().toISOString(), state: { ...c.state, narrative: st } }, interaction, entries, followUp };
}

/** Começa a narrativa (primeira cena) numa campanha que ainda não tem estado narrativo. */
export { startNarrative } from './state';

/** Próxima cena por pedido do jogador ("próxima cena", "continue"), sem decisões automáticas. */
export function nextScene(campaign: CampaignRecord, stateRevision: number, placeId?: string): { ok: true; campaign: CampaignRecord } | { ok: false; message: string } {
  const st = campaign.state.narrative;
  if (!st?.scene) return { ok: false, message: 'A narrativa ainda não começou.' };
  if (st.scene.pendingDecision) return { ok: false, message: `Há uma decisão pendente: ${st.scene.pendingDecision.prompt} Ela precisa ser resolvida ou explicitamente ignorada (§74).` };
  const subject = narrativeSubject(campaign);
  const dest = placeId ?? leaveDestination(subject, st.scene.placeId);
  const next = openScene(st, subject, { reason: 'next', stateRevision, placeId: dest });
  return { ok: true, campaign: { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: next } } };
}

/** Conclui o capítulo (nunca com decisão pendente) → memória + corpo integral. */
export function finishChapter(campaign: CampaignRecord): { ok: true; campaign: CampaignRecord; entries: EntryInput[]; bodies: Omit<ChapterBody, 'campaignId'>[] } | { ok: false; message: string } {
  const st = campaign.state.narrative;
  if (!st) return { ok: false, message: 'A narrativa ainda não começou.' };
  const r = completeChapter(st, campaign.state.time.clock.now, campaign.protagonistId);
  if ('error' in r) return { ok: false, message: r.error };
  // O capítulo seguinte começa numa cena nova no mesmo lugar (nada se perde entre capítulos).
  const next = st.scene ? openScene(r.state, narrativeSubject(campaign), { reason: 'next', stateRevision: st.scene.refs.stateRevision + 1, placeId: st.scene.placeId }) : r.state;
  return { ok: true, campaign: { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: next } }, entries: [r.entry], bodies: [r.body] };
}

/**
 * Regenera SÓ o texto da última interação (§89): o resultado, os sorteios, o tempo e a memória
 * ficam idênticos. A variação vem do contador de regenerações.
 */
export function regenerateNarration(campaign: CampaignRecord, interactionId: string): { ok: true; campaign: CampaignRecord } | { ok: false; message: string } {
  const st = campaign.state.narrative;
  const sc = st?.scene;
  const it = sc?.interactions.at(-1);
  if (!st || !sc || !it || it.id !== interactionId) return { ok: false, message: 'Só a descrição da última ação da cena atual pode ser regenerada.' };
  const subject = narrativeSubject(campaign);
  const regeneration = (it.narration?.regenerations ?? 0) + 1;
  if (regeneration > NarrativeWindows.maxRegenerations) return { ok: false, message: 'Limite de regenerações desta descrição atingido.' };
  const detailFor = (i: number) => pick(placeDetails(sc.placeId).length ? placeDetails(sc.placeId) : ['nada fora do comum.'], `${it.id}:d${i}`);
  const narration = narrateLocal({ interaction: it, scene: sc, voice: { ...subject.voice, perspective: st.prefs.perspective }, prefs: st.prefs, protagonistId: subject.protagonistId, regeneration, detailFor });
  const next: Interaction = { ...it, narration };
  return { ok: true, campaign: { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: replaceReading({ ...st, scene: appendInteraction(sc, next) }, next, sc.id) } } };
}

/** Depois de um avanço do tempo CONFIRMADO pelo motor temporal: nova cena com transição honesta. */
export function sceneAfterAdvance(campaign: CampaignRecord, stateRevision: number, summary: string): CampaignRecord {
  const st = campaign.state.narrative;
  if (!st?.scene) return campaign;
  const subject = narrativeSubject(campaign);
  const next = openScene(st, subject, { reason: 'time-skip', stateRevision, placeId: leaveDestination(subject, ''), transition: clip(`O tempo passou. ${summary}`, 600) });
  return { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: next } };
}

/** "Outras opções" (§90): novas sugestões; nada acontece no mundo e o tempo não passa. */
export function otherOptions(campaign: CampaignRecord): { ok: true; campaign: CampaignRecord } | { ok: false; message: string } {
  const st = campaign.state.narrative;
  if (!st?.scene) return { ok: false, message: 'A narrativa ainda não começou.' };
  if (st.scene.pendingDecision) return { ok: false, message: 'Num ponto de decisão as opções são as da própria situação. Você também pode escrever outra coisa.' };
  const next = regenerateChoices(st, narrativeSubject(campaign).scenarioId);
  return { ok: true, campaign: { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: next } } };
}

/**
 * Aplica o resultado de um provedor de IA à narração de uma interação JÁ confirmada (§88, §118).
 * Só o texto pode mudar; texto inconsistente é descartado e a narração local permanece.
 */
export function applyAiNarration(
  campaign: CampaignRecord,
  interactionId: string,
  result: { ok: true; narration: AiNarration; usage: { inputTokens: number; outputTokens: number } | null; provider: string } | { ok: false; error: string },
  estimatedInputTokens = 0,
): { campaign: CampaignRecord; accepted: boolean; issues: string[] } {
  const st = campaign.state.narrative;
  const sc = st?.scene;
  const it = sc?.interactions.find((x) => x.id === interactionId);
  if (!st || !sc || !it) return { campaign, accepted: false, issues: ['A interação não está mais na cena atual.'] };
  const subject = narrativeSubject(campaign);
  let accepted = false;
  let issues: string[] = [];
  let narration = it.narration;
  if (result.ok) {
    const chk = checkNarration({ proposal: result.narration, interaction: it, scene: sc, protagonist: { id: subject.protagonistId, name: subject.voice.name }, regeneration: it.narration?.regenerations ?? 0, provider: result.provider });
    if (chk.ok) {
      narration = mergeWithEngineNotices(chk.narration, it.narration);
      accepted = true;
    } else issues = chk.issues;
  } else issues = [result.error];
  if (!accepted && narration) narration = { ...narration, source: 'safe-local', issues: issues.map((x) => clip(x, 200)).slice(0, 10) };
  const u = st.usage;
  const usage = {
    ...u,
    calls: u.calls + 1,
    failures: u.failures + (accepted ? 0 : 1),
    inputTokens: u.inputTokens + (result.ok && result.usage ? result.usage.inputTokens : 0),
    outputTokens: u.outputTokens + (result.ok && result.usage ? result.usage.outputTokens : 0),
    estimatedCalls: u.estimatedCalls + (result.ok && result.usage ? 0 : estimatedInputTokens > 0 ? 1 : 0),
  };
  const next: Interaction = { ...it, narration };
  return { campaign: { ...campaign, state: { ...campaign.state, narrative: replaceReading({ ...st, usage, scene: appendInteraction(sc, next) }, next, sc.id) } }, accepted, issues };
}

/** Ajusta preferências narrativas da campanha (não reescreve nada do passado, §92). */
export function setNarrativePrefs(campaign: CampaignRecord, patch: unknown): { ok: true; campaign: CampaignRecord } | { ok: false; message: string } {
  const st = campaign.state.narrative;
  if (!st) return { ok: false, message: 'A narrativa ainda não começou.' };
  const p = narrativePrefsSchema.partial().safeParse(patch);
  if (!p.success) return { ok: false, message: 'Preferência inválida.' };
  return { ok: true, campaign: { ...campaign, updatedAt: new Date().toISOString(), state: { ...campaign.state, narrative: { ...st, prefs: { ...st.prefs, ...p.data } } } } };
}
