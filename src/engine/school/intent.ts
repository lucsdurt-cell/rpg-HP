/**
 * Ações escolares escritas pelo jogador (etapa 10, §239). Puro.
 *
 * Reconhece um conjunto PEQUENO e explícito de pedidos escolares ("estudar todas as disciplinas",
 * "pedir ajuda ao professor Flitwick", "criar rotina permanente de estudos", "passar a tarde com meus
 * amigos", "estudar até o próximo exame") e os resolve pelos motores reais: tempo por `occupyWith`,
 * agenda e planos por `executeSchoolCommand`, avanço pelo motor temporal. Quando falta informação,
 * pede esclarecimento — nunca finge compreensão ilimitada. O que não é reconhecido aqui segue para o
 * interpretador geral da narrativa.
 */
import { SOCIAL_CATEGORY_LABEL } from '@/data/npc/vocabulary';
import { SUBJECTS, studyActivityId, subjectDef, type SubjectId } from '@/data/school/subjects';
import { normalizeText } from '@/engine/memory/normalize';
import { peopleList } from '@/engine/npc/view';
import { protagonistContext } from '@/engine/npc/context';
import { occupyWith } from '@/engine/time/advance';
import { applySim, simFromCampaign } from '@/engine/time/campaignTime';
import { minuteOfDay } from '@/engine/time/calendar';
import { classDuring } from './narrative';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { TimeAdvanceRequest } from '@/services/validation/timeSchemas';
import { executeSchoolCommand } from './commands';
import { institutionAt } from './institution';
import { activeYear } from './simulate';

export type SchoolAction =
  | { kind: 'study-all'; minutes: number }
  | { kind: 'teacher-help'; teacher: string | null }
  | { kind: 'study-routine'; subjectId: SubjectId | null; minutes: number }
  | { kind: 'friends-afternoon' }
  | { kind: 'study-until-exam' };

export interface SchoolActionOutcome {
  campaign: CampaignRecord;
  /** Ação do catálogo usada para narrar (estudo, pergunta, rotina, conversa, avanço). */
  actionId: 'study' | 'ask' | 'routine-status' | 'say' | 'advance-time';
  grade: 'automatic' | 'clarification' | 'blocked';
  summary: string;
  report: string[];
  minutes: number;
  followUp: { kind: 'advance'; request: Omit<TimeAdvanceRequest, 'operationId'> } | null;
}

const SUBJECT_WORDS: Array<[RegExp, SubjectId]> = [
  [/transfigura/, 'transfiguration'], [/feitic/, 'charms'], [/poc(ao|oes)/, 'potions'], [/defesa|artes das trevas|dcat/, 'dada'], [/herbolog/, 'herbology'],
  [/historia da magia/, 'history'], [/astronom/, 'astronomy'], [/\bvoo\b|vassoura/, 'flying'], [/aritmanc/, 'arithmancy'], [/runas/, 'runes'],
  [/adivinha/, 'divination'], [/criaturas/, 'creatures'], [/estudo dos trouxas|trouxas/, 'muggle-studies'],
];

const subjectIn = (n: string): SubjectId | null => SUBJECT_WORDS.find(([re]) => re.test(n))?.[1] ?? null;

function minutesIn(n: string): number | null {
  const h = /(\d{1,2})\s*(h|horas?)\b/.exec(n);
  if (h) return Math.min(360, Number(h[1]) * 60);
  const m = /(\d{1,3})\s*(min|minutos?)\b/.exec(n);
  if (m) return Math.min(360, Number(m[1]));
  if (/\b(uma|1) hora\b/.test(n)) return 60;
  if (/\bduas horas\b/.test(n)) return 120;
  if (/\btres horas\b/.test(n)) return 180;
  return null;
}

/** Reconhece um pedido escolar. `null` = não é escolar (segue o interpretador geral). */
export function schoolActionOf(c: CampaignRecord, text: string): SchoolAction | null {
  const s = c.state.school;
  if (!s || s.student.status !== 'enrolled') return null;
  const n = normalizeText(text);
  if (/\bestud\w*\b.*\btodas as (disciplinas|materias)\b/.test(n)) return { kind: 'study-all', minutes: minutesIn(n) ?? 120 };
  if (/\b(pedir|peco|pedirei|vou pedir|procuro|procurar)\b.*\bajuda\b.*\b(professor|professora|prof)\b/.test(n) || /\bajuda (ao|a|do|da) (professor|professora)\b/.test(n)) {
    const m = /\b(?:professor|professora|prof)\.?\s+([a-z][a-z-]+)/.exec(n);
    return { kind: 'teacher-help', teacher: m?.[1] ?? null };
  }
  if (/\b(cri\w*|mont\w*|fac\w*)\b.*\brotina\b.*\bestud/.test(n) || /\brotina (permanente )?de estudos?\b/.test(n)) return { kind: 'study-routine', subjectId: subjectIn(n), minutes: minutesIn(n) ?? 60 };
  if (/\bpass\w* a tarde\b.*\b(amig\w*|colegas)\b/.test(n)) return { kind: 'friends-afternoon' };
  if (/\bestud\w*\b.*\bate (o |a )?(proxim\w* )?(exame|prova|avaliac\w*)/.test(n)) return { kind: 'study-until-exam' };
  return null;
}

const enrolledNow = (c: CampaignRecord): SubjectId[] =>
  (activeYear(c.state.school!)?.enrollments ?? []).filter((e) => e.status === 'active' && e.subjectId !== 'flying').map((e) => e.subjectId);

const hhmm = (m: number) => `${Math.floor(minuteOfDay(m) / 60)}h${String(minuteOfDay(m) % 60).padStart(2, '0')}`;

const base = (c: CampaignRecord, actionId: SchoolActionOutcome['actionId']): SchoolActionOutcome => ({ campaign: c, actionId, grade: 'automatic', summary: '', report: [], minutes: 0, followUp: null });
const clarify = (c: CampaignRecord, actionId: SchoolActionOutcome['actionId'], text: string): SchoolActionOutcome => ({ ...base(c, actionId), grade: 'clarification', summary: text });

/** Resolve o pedido escolar pelos motores reais. Determinístico (`opId` = id da ação). */
export function resolveSchoolAction(c: CampaignRecord, a: SchoolAction, opId: string): SchoolActionOutcome {
  const now = c.state.time.clock.now;
  switch (a.kind) {
    case 'study-all': {
      const subjects = enrolledNow(c);
      if (!subjects.length) return clarify(c, 'study', 'Você não tem disciplinas ativas neste momento (fora do ano letivo?). Diga qual matéria quer revisar.');
      const each = Math.max(15, Math.floor(a.minutes / subjects.length));
      const clash = classDuring(c, now, now + each * subjects.length);
      if (clash) return clarify(c, 'study', `Você tem aula de ${clash.name} às ${hhmm(clash.start)}: estudar agora seria faltar. Diga por quanto tempo (ex.: “estudar todas as disciplinas por 1 hora”) depois das aulas, ou avance até o fim das aulas.`);
      // Uma sessão curta por disciplina, em sequência, pelo motor temporal (rendimento real de cada uma).
      let sim = simFromCampaign(c);
      const done: string[] = [];
      for (const sid of subjects) {
        sim = occupyWith(sim, each, studyActivityId(sid), 'study', `Estudo de ${subjectDef(sid).name}`);
        done.push(subjectDef(sid).name);
      }
      const next = applySim(c, sim.time, sim.char.mechanics);
      return {
        ...base(next, 'study'), minutes: next.state.time.clock.now - now,
        summary: `Você reparte o estudo entre ${subjects.length} disciplinas (${each} min cada). Sessões curtas rendem pouco em cada matéria; para um hábito, peça uma rotina permanente de estudos de uma disciplina.`,
        report: [`Disciplinas: ${done.join(', ')}.`],
      };
    }
    case 'teacher-help': {
      const inst = institutionAt(now, c.state.history ?? null, c.settings.rules.canonFidelity !== 'sandbox');
      const subjects = enrolledNow(c);
      const options = subjects.map((sid) => ({ sid, t: inst.teachers[sid] }));
      const hit = a.teacher ? options.find((o) => normalizeText(o.t.name).split(/\s+/).includes(a.teacher!)) : null;
      if (!hit) {
        const list = options.map((o) => `${o.t.name} (${subjectDef(o.sid).name})`).join('; ');
        return clarify(c, 'ask', a.teacher ? `Nenhum professor das suas disciplinas atuais se chama “${a.teacher}”. Professores agora: ${list}.` : `Qual professor? ${list}.`);
      }
      const r = executeSchoolCommand(c, { type: 'ask-teacher-help', operationId: `${opId}:help`, subjectId: hit.sid }, 'player');
      if (!r.ok) return { ...base(c, 'ask'), grade: 'blocked', summary: r.message };
      return { ...base(r.campaign, 'ask'), summary: r.message };
    }
    case 'study-routine': {
      if (!a.subjectId) {
        const list = enrolledNow(c).map((sid) => subjectDef(sid).name).join(', ');
        return clarify(c, 'routine-status', `Rotina de estudos de qual disciplina? Diga, por exemplo, “criar rotina permanente de estudos de Poções, 1 hora”. Suas disciplinas: ${list || 'nenhuma ativa'}.`);
      }
      const name = SUBJECTS.find((x) => x.id === a.subjectId)?.name ?? a.subjectId;
      // Noite dos dias úteis (depois das aulas e do jantar, antes do toque de recolher); horário flexível.
      const r = executeSchoolCommand(c, { type: 'create-study-plan', operationId: `${opId}:plan`, subjectId: a.subjectId, target: 'current', unitId: null, mode: 'mixed', methodId: null, bookId: null, weekdays: [1, 2, 3, 4, 5], startMinute: 19 * 60 + 30, minutes: a.minutes }, 'player');
      if (!r.ok) return { ...base(c, 'routine-status'), grade: 'blocked', summary: r.message };
      return { ...base(r.campaign, 'routine-status'), summary: `${r.message} Plano permanente de ${name}: dias úteis às 19h30, ${a.minutes} min. Pause ou encerre na página Hogwarts.` };
    }
    case 'friends-afternoon': {
      const m = minuteOfDay(now);
      if (m >= 17 * 60 || m < 12 * 60) return clarify(c, 'say', m < 12 * 60 ? 'Ainda é manhã: avance até a tarde ou diga “passar a próxima hora com meus amigos”.' : 'A tarde já terminou. Que tal a noite na sala comunal?');
      const self = protagonistContext(c);
      const friendLabels = new Set([SOCIAL_CATEGORY_LABEL.friend, SOCIAL_CATEGORY_LABEL['close-friend']]);
      const friends = c.state.social ? peopleList(c.state.social, self, now, c.state.history ?? null).filter((p) => p.categories.some((x) => friendLabels.has(x))).slice(0, 4) : [];
      const minutes = Math.max(30, 17 * 60 + 30 - m);
      const clash = classDuring(c, now, now + minutes);
      if (clash) return clarify(c, 'say', `Há aula de ${clash.name} às ${hhmm(clash.start)}. Passar a tarde com os amigos seria faltar: confirme escrevendo “faltar à aula de ${clash.name}” ou espere o fim das aulas.`);
      const sim = occupyWith(simFromCampaign(c), minutes, 'conversation', 'social', friends.length ? `Tarde com ${friends.map((f) => f.name).join(', ')}` : 'Tarde com colegas');
      const next = applySim(c, sim.time, sim.char.mechanics);
      return {
        ...base(next, 'say'), minutes,
        summary: friends.length ? `A tarde passa com ${friends.map((f) => f.name).join(', ')}.` : 'Você ainda não tem amizades registradas: a tarde passa com colegas da casa, conversas sem compromisso.',
        report: friends.length ? [] : ['Amizades surgem da convivência registrada pela vida social (página Pessoas).'],
      };
    }
    case 'study-until-exam': {
      const s = c.state.school!;
      const yr = activeYear(s);
      const exam = yr?.exams.filter((e) => e.status === 'scheduled' && e.at > now + 60).sort((x, y) => x.at - y.at)[0] ?? null;
      if (!exam) return clarify(c, 'advance-time', 'Ainda não há prova marcada (as provas finais entram na agenda em maio). Diga até quando quer estudar, por exemplo “avançar duas semanas”.');
      const plans = s.studyPlans.filter((p) => p.status === 'active');
      if (!plans.length) return clarify(c, 'advance-time', 'Você não tem plano de estudo ativo: o avanço só manteria as aulas. Crie um antes, por exemplo “criar rotina permanente de estudos de Feitiços”.');
      return {
        ...base(c, 'advance-time'),
        summary: `Avanço até a véspera da prova de ${subjectDef(exam.subjectId).name}, mantendo aulas e ${plans.length} plano(s) de estudo (interrupções e relatório reais).`,
        followUp: { kind: 'advance', request: { target: { kind: 'until', at: exam.at - 12 * 60 }, policy: 'balanced', stopOn: [], keepRoutines: true, report: 'summary' } },
      };
    }
  }
}
