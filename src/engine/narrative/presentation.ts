/**
 * View model da História com campanha real (etapa 6, §141–§150). Puro: os componentes só exibem.
 * Separa narração, falas de NPC, falas do protagonista e avisos do mestre (§82); o relatório
 * mecânico fica à parte e recolhível.
 */
import { APPROACH_LABEL, SCENE_KIND_LABEL } from '@/data/narrative/labels';
import { fromWorldMinute } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { DialogueBlock, SceneChoice } from '@/services/validation/narrativeSchemas';
import type { NarrativeChoice } from '@/types/domain';
import { formatGameDate } from '@/utils/format';
import { canCompleteChapter } from './chapters';

export interface StoryBlockView {
  id: string;
  kind: DialogueBlock['speakerKind'];
  speaker: string;
  text: string;
}

export interface StoryTurnView {
  id: string;
  /** O que o jogador escolheu ou escreveu (literal). */
  input: string;
  inputKind: 'choice' | 'custom' | 'master';
  blocks: StoryBlockView[];
  report: string[];
  canRegenerate: boolean;
}

export interface StoryView {
  chapterLabel: string;
  chapterTitle: string;
  sceneTitle: string;
  sceneKind: string;
  location: string;
  when: string;
  present: { id: string; name: string; role: string }[];
  situation: string;
  opening: StoryBlockView[];
  olderCount: number;
  turns: StoryTurnView[];
  choices: NarrativeChoice[];
  pendingDecision: string | null;
  finishBlocked: string | null;
  stateRevision: number;
  pastScenes: number;
  reportsOpen: boolean;
}

function hhmm(m: number) {
  const d = fromWorldMinute(m);
  return `${formatGameDate(d)}, ${String(d.hour).padStart(2, '0')}h${String(d.minute).padStart(2, '0')}`;
}

/** Riscos que sempre merecem aparecer (informação indispensável, 7.2 §34). */
const RELEVANT_RISKS = new Set(['moderate', 'high', 'extreme']);

export interface ChoiceViewOptions {
  showCategory?: boolean;
  /** Duração só quando o jogador pediu (`prefs.showDuration`; desligado por padrão, 7.2 §13). */
  showDuration?: boolean;
  riskDisplay?: 'immersive' | 'general' | 'detailed';
}

export function choiceView(c: SceneChoice, o: ChoiceViewOptions = {}): NarrativeChoice {
  const notes = [c.riskNote, c.limitation].filter(Boolean).join(' ');
  const risk = o.riskDisplay ?? 'general';
  const showRisk = risk === 'detailed' || (risk === 'general' && RELEVANT_RISKS.has(c.knownRisk)) || (risk === 'immersive' && (c.knownRisk === 'high' || c.knownRisk === 'extreme'));
  return {
    id: c.id,
    title: c.text,
    description: notes || undefined,
    category: o.showCategory ? APPROACH_LABEL[c.approach] : undefined,
    available: c.available,
    unavailableReason: c.unavailableReason || undefined,
    knownRisk: showRisk ? c.knownRisk : undefined,
    estimatedMinutes: o.showDuration ? (c.estimatedMinutes ?? undefined) : undefined,
  };
}

const block = (b: DialogueBlock): StoryBlockView => ({ id: b.id, kind: b.speakerKind, speaker: b.speaker, text: b.text });

export function storyView(c: CampaignRecord): StoryView | null {
  const st = c.state.narrative;
  const sc = st?.scene;
  if (!st || !sc) return null;
  const last = sc.interactions.at(-1)?.id ?? null;
  const finish = canCompleteChapter(st);
  return {
    chapterLabel: st.chapter ? `Capítulo ${st.chapter.number}` : '',
    chapterTitle: st.chapter?.title ?? '',
    sceneTitle: sc.title,
    sceneKind: SCENE_KIND_LABEL[sc.kind],
    location: sc.location,
    when: hhmm(c.state.time.clock.now),
    present: sc.present.map((p) => ({ id: p.id, name: p.name, role: p.role })),
    situation: sc.situation,
    opening: sc.opening.map(block),
    olderCount: sc.olderInteractions,
    turns: sc.interactions.map((it) => ({
      id: it.id,
      input: it.choiceText || it.originalText,
      inputKind: it.choiceId ? 'choice' : it.mode === 'master' ? 'master' : 'custom',
      blocks: (it.narration?.blocks ?? []).map(block),
      report: it.outcomes.flatMap((o) => o.report).slice(0, 30),
      canRegenerate: it.id === last && !!it.narration,
    })),
    choices: sc.choices.map((x) => choiceView(x, { showCategory: st.prefs.showCategories, showDuration: st.prefs.showDuration, riskDisplay: st.prefs.riskDisplay })),
    reportsOpen: !st.prefs.collapseReports,
    pendingDecision: sc.pendingDecision?.prompt ?? null,
    finishBlocked: finish.ok ? null : finish.message,
    stateRevision: sc.refs.stateRevision,
    pastScenes: st.pastScenes.length,
  };
}
