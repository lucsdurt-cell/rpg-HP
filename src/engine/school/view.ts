/**
 * View models da página Hogwarts (etapa 10). Puros: a interface só exibe o que sai daqui.
 *
 * Só o que o protagonista sabe: eventos com `known`, obras reservadas ocultas sem autorização,
 * notas de outros estudantes nunca aparecem, provas futuras só depois de marcadas, segredos do
 * castelo só depois de descobertos. Olhar a página nunca passa o tempo.
 */
import { CURRICULUM_VERSION, unitsOf } from '@/data/school/curriculum';
import { HOUSES, houseDef } from '@/data/school/houses';
import { SCHOOL_PLACES } from '@/data/school/institution';
import { BOOK_BY_ID, LIBRARY_BOOKS } from '@/data/school/library';
import { CLUBS, PREP_ITEMS } from '@/data/school/life';
import { SUBJECTS, TEACHING_METHOD_LABEL, subjectDef, type SubjectId } from '@/data/school/subjects';
import { RULE_BY_ID } from '@/data/school/regulations';
import { SCHOOL_RULES_VERSION } from '@/data/rules/schoolRules';
import { dateOf, dayNumber, formatDate, formatMinute, formatShortDate, formatTime, WEEKDAY_LABEL } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import type { SchoolState, StudentStatus } from '@/services/validation/schoolSchemas';
import { schoolCtxOf } from './context';
import { houseOrNull } from './discipline';
import { institutionAt } from './institution';
import { LEARNING_STATE_LABEL, missingPrerequisites, subjectMastery, unitRatios, unitState } from './learning';
import { activeLoans, hasPermission } from './library';
import { standings } from './points';
import { activeYear, currentUnit, masteryLabel, startYearOf } from './simulate';
import { conflictsAmong, groupFor, groupMeets, schoolYearOf, timetableFor, type HouseId } from './timetable';

export const STUDENT_STATUS_LABEL: Record<StudentStatus, string> = {
  'not-eligible': 'Ainda sem idade para Hogwarts',
  'awaiting-letter': 'Aguardando a carta de admissão',
  'letter-received': 'Carta recebida: falta responder',
  declined: 'Admissão recusada',
  enrolled: 'Matriculado(a) em Hogwarts',
  graduated: 'Formado(a) em Hogwarts',
  'graduated-before': 'Formado(a) antes do início da campanha',
  withdrawn: 'Saiu da escola',
  'other-school': 'Estuda em outra escola',
  'home-schooled': 'Educação em casa',
  'not-enrolled': 'Sem matrícula em Hogwarts',
  adult: 'Adulto(a): fora da idade escolar',
};

const STANDING_LABEL: Record<SchoolState['student']['standing'], string> = { good: 'Boa situação', warned: 'Advertido(a)', probation: 'Em observação', suspended: 'Suspenso(a)', expelled: 'Expulso(a)' };
const OUTCOME_LABEL: Record<NonNullable<SchoolState['years'][number]['outcome']>, string> = { promoted: 'Aprovado(a)', 'promoted-with-gaps': 'Aprovado(a) com pendências', graduated: 'Formado(a)', none: 'Sem resultado' };
const band = (v: number) => (v >= 80 ? 'muito alta' : v >= 60 ? 'alta' : v >= 40 ? 'média' : v >= 20 ? 'baixa' : 'muito baixa');
const pct = (r: number) => `${Math.round(Math.min(1.5, r) * 100)} %`;

export interface SchoolView {
  campaign: CampaignRecord;
  school: SchoolState;
  now: number;
  nowLabel: string;
  status: { id: StudentStatus; label: string; year: number | null; house: string | null; standing: string; schoolLabel: string };
  overview: {
    headmaster: string;
    headOfHouse: string | null;
    measures: string[];
    closed: boolean;
    todayClasses: Array<{ time: string; subject: string; room: string }>;
    openHomework: number;
    upcomingExams: Array<{ subject: string; when: string; component: string }>;
    unreadLetters: number;
    timeTurner: string;
    prep: Array<{ id: string; label: string; acquired: boolean }>;
    recent: Array<{ when: string; text: string }>;
    letterPending: boolean;
  };
  subjects: Array<{
    id: SubjectId; name: string; teacher: string; level: string; status: string; currentUnit: string | null; theory: string; practice: string; masteryLabel: string;
    attended: number; missed: number; recovered: number; missedUnits: number; openHomework: number; plans: number;
    units: Array<{ id: string; name: string; state: string; theory: string; practice: string; missingPrereq: string[]; advanced: boolean }>;
  }>;
  timetable: { year: number | null; house: string | null; days: Array<{ day: string; slots: Array<{ time: string; subject: string; room: string; houses: string }> }>; conflicts: string[] };
  teachers: Array<{ subject: string; name: string; source: string; style: string; methods: string; clarity: string; strictness: string; warmth: string; practice: string; availability: string }>;
  classmates: Array<{ name: string; house: string; year: number | null }>;
  exams: { upcoming: Array<{ subject: string; when: string; component: string; kind: string }>; done: Array<{ subject: string; when: string; component: string; grade: string; factors: string }> };
  reportCard: Array<{ year: number; startYear: number; status: string; outcome: string; finals: Array<{ subject: string; grade: string }>; homework: string }>;
  qualifications: Array<{ kind: string; subject: string; grade: string; year: number }>;
  reports: Array<{ id: string; title: string; when: string; lines: string[] }>;
  library: { loans: Array<{ id: string; title: string; due: string; overdue: boolean }>; permissions: string[]; catalog: Array<{ id: string; title: string; author: string; subject: string; quality: string; canBorrow: boolean }>; restrictedNote: string; lastSearch: { query: string; results: string[] } | null };
  houses: { standings: Array<{ house: string; points: number; mine: boolean }>; ledger: Array<{ when: string; text: string; delta: number }>; cups: Array<{ year: string; winner: string }>; mine: { name: string; values: string; commonRoom: string; traditions: string[] } | null; roles: string[] };
  clubs: { available: Array<{ id: string; name: string; goal: string; entry: string; when: string; member: boolean; contract: boolean; note: string }>; created: Array<{ id: string; name: string; goal: string; status: string }> };
  history: { events: Array<{ when: string; text: string }>; letters: Array<{ id: string; title: string; from: string; when: string; text: string; read: boolean }>; violations: Array<{ when: string; rule: string; discovered: string; actions: string }>; detentions: Array<{ when: string; task: string; by: string }>; places: string[] };
  config: SchoolState['config'];
  versions: { curriculum: string; rules: string };
}

const subjectName = (id: SubjectId) => subjectDef(id).name;

/** Monta tudo o que a página mostra. `c` deve estar sincronizada (a loja ou a página fazem isso sem gravar). */
export function schoolView(c: CampaignRecord): SchoolView | null {
  const s = c.state.school;
  if (!s) return null;
  const ctx = schoolCtxOf(c);
  const now = ctx.now;
  const inst = institutionAt(now, ctx.history, ctx.canon);
  const yr = activeYear(s);
  const house = houseOrNull(ctx.self.house);
  const dn = dayNumber(dateOf(now));
  const sy = yr?.startYear ?? startYearOf(dateOf(now));
  const tt = timetableFor(sy);
  const enrolled = (yr?.enrollments ?? []).filter((e) => e.status === 'active');
  const groups = enrolled.map((e) => groupFor(tt, yr!.year, house, e.subjectId)).filter((g): g is NonNullable<typeof g> => !!g);

  const today = groups
    .filter((g) => groupMeets(g, sy, dn))
    .flatMap((g) => g.slots.filter((x) => x.day === dateWeekday(now)).map((x) => ({ start: x.start, subject: subjectName(g.subjectId), room: subjectDef(g.subjectId).room })))
    .sort((a, b) => a.start - b.start)
    .map((x) => ({ time: hm(x.start), subject: x.subject, room: x.room }));

  const exams = yr?.exams ?? [];
  const upcoming = exams.filter((e) => e.status === 'scheduled' && e.at >= now).sort((a, b) => a.at - b.at);
  const view: SchoolView = {
    campaign: c,
    school: s,
    now,
    nowLabel: formatMinute(now),
    status: {
      id: s.student.status, label: STUDENT_STATUS_LABEL[s.student.status], year: yr?.year ?? null, house: house ? houseDef(house).name : null, standing: STANDING_LABEL[s.student.standing],
      schoolLabel: s.student.schoolId === 'hogwarts' ? 'Escola de Magia e Bruxaria de Hogwarts' : s.student.schoolId,
    },
    overview: {
      headmaster: inst.headmaster?.name ?? 'Sem registro de diretor(a) nesta época',
      headOfHouse: house ? (inst.heads[house]?.name ?? 'Sem registro') : null,
      measures: inst.measures,
      closed: inst.closed,
      todayClasses: today,
      openHomework: (yr?.homework ?? []).filter((h) => h.status === 'open').length,
      upcomingExams: upcoming.slice(0, 6).map((e) => ({ subject: subjectName(e.subjectId), when: formatMinute(e.at), component: componentLabel(e.component) })),
      unreadLetters: s.letters.filter((l) => !l.read).length,
      timeTurner: { none: 'Não solicitado', requested: 'Pedido em análise', denied: 'Pedido negado', granted: 'Concedido pela direção (uso restrito às aulas)' }[s.student.timeTurner.status],
      prep: PREP_ITEMS.map((p) => ({ id: p.id, label: p.label, acquired: !!s.student.prep[p.id]?.acquired })),
      recent: s.events.filter((e) => e.known).slice(-8).reverse().map((e) => ({ when: formatShortDate(dateOf(e.at)), text: e.text })),
      letterPending: s.student.status === 'letter-received',
    },
    subjects: enrolled.map((e) => {
      const def = subjectDef(e.subjectId);
      const t = inst.teachers[e.subjectId];
      const m = subjectMastery(s.learning, e.subjectId, yr!.year, yr!.year);
      const att = yr!.attendance[e.subjectId] ?? { attended: 0, missed: 0, recovered: 0 };
      const cu = currentUnit(yr!, e.subjectId, ctx, dn);
      return {
        id: e.subjectId, name: def.name, teacher: t.name, level: e.level === 'newt' ? 'N.I.E.M.' : def.category === 'elective' ? 'Optativa' : def.category === 'introductory' ? 'Introdutória' : 'Obrigatória',
        status: 'Cursando', currentUnit: cu ? (unitsOf(e.subjectId, yr!.year).find((u) => u.id === cu)?.name ?? null) : null,
        theory: pct(m.t), practice: pct(m.p), masteryLabel: masteryLabel(Math.min(m.t, m.p)),
        attended: att.attended, missed: att.missed, recovered: att.recovered,
        missedUnits: yr!.missedUnits.filter((u) => u.startsWith(`${e.subjectId}.`)).length,
        openHomework: yr!.homework.filter((h) => h.subjectId === e.subjectId && h.status === 'open').length,
        plans: s.studyPlans.filter((p) => p.subjectId === e.subjectId && p.status === 'active').length,
        units: unitsOf(e.subjectId, yr!.year).map((u) => {
          const r = unitRatios(s.learning[u.id], u.id);
          return { id: u.id, name: u.name, state: LEARNING_STATE_LABEL[unitState(s.learning[u.id], u.id)], theory: pct(r.t), practice: pct(r.p), missingPrereq: missingPrerequisites(s.learning, u.id), advanced: u.advanced };
        }),
      };
    }),
    timetable: {
      year: yr?.year ?? null,
      house: house ? houseDef(house).name : null,
      days: [1, 2, 3, 4, 5].map((d) => ({
        day: WEEKDAY_LABEL[d] ?? '',
        slots: groups
          .flatMap((g) => g.slots.filter((x) => x.day === d).map((x) => ({ start: x.start, g })))
          .sort((a, b) => a.start - b.start)
          .map(({ start, g }) => ({ time: `${hm(start)}–${hm(start + g.minutes)}`, subject: subjectName(g.subjectId), room: subjectDef(g.subjectId).room, houses: g.houses.map((h) => houseDef(h).name).join(' e ') })),
      })),
      conflicts: conflictsAmong(groups).map(([a, b]) => `${subjectName(a)} × ${subjectName(b)}`),
    },
    teachers: SUBJECTS.filter((x) => (yr ? enrolled.some((e) => e.subjectId === x.id) : x.category === 'core')).map((x) => {
      const t = inst.teachers[x.id];
      const p = t.profile;
      return {
        subject: x.name, name: t.name, source: t.source === 'canon' ? 'Registro das obras' : t.source === 'campaign' ? 'Mudança desta campanha' : 'Professor(a) sem registro (genérico)',
        style: p.style, methods: p.methods.map((mm) => TEACHING_METHOD_LABEL[mm]).join(', '), clarity: band(p.clarity), strictness: band(p.strictness), warmth: band(p.warmth),
        practice: p.practiceAllowed < 0.5 ? 'pouca prática em aula' : p.practiceAllowed < 0.9 ? 'prática reduzida' : 'prática completa', availability: band(p.availability * 100),
      };
    }),
    classmates: ctx.npcs
      .filter((n) => yr && schoolYearOf(n.entryYear, sy) === yr.year && (!house || n.house === house))
      .slice(0, 40)
      .map((n) => ({ name: n.name, house: n.house ? houseDef(n.house).name : '—', year: yr?.year ?? null })),
    exams: {
      upcoming: upcoming.map((e) => ({ subject: subjectName(e.subjectId), when: formatMinute(e.at), component: componentLabel(e.component), kind: kindLabel(e.kind) })),
      done: s.years.flatMap((y) => y.assessments).slice(-60).reverse().map((a) => ({
        subject: subjectName(a.subjectId), when: formatShortDate(dateOf(a.at)), component: componentLabel(a.component), grade: a.absence ? 'Ausente' : (a.grade ?? '—'),
        factors: a.absence ? 'Não compareceu: sem nota.' : `conhecimento ${a.factors.knowledge / 10} · experiência ${a.factors.experience / 10} · atributos ${a.factors.attributes / 10} · preparação ${a.factors.preparation / 10} · fadiga −${a.factors.fatigue / 10} · acaso ${a.factors.luck / 10}`,
      })),
    },
    reportCard: s.years.map((y) => {
      const hw = Object.values(y.homeworkSummary).reduce((acc, v) => ({ done: acc.done + (v?.done ?? 0), late: acc.late + (v?.late ?? 0), missing: acc.missing + (v?.missing ?? 0) }), { done: 0, late: 0, missing: 0 });
      const open = y.homework.reduce((acc, h) => ({ done: acc.done + (h.status === 'done' ? 1 : 0), late: acc.late + (h.status === 'late' ? 1 : 0), missing: acc.missing + (h.status === 'missing' ? 1 : 0) }), hw);
      return {
        year: y.year, startYear: y.startYear, status: y.preCampaign ? 'Antes do início da campanha (sem registro)' : y.status === 'active' ? 'Em andamento' : y.status === 'completed' ? 'Concluído' : 'Interrompido',
        outcome: y.outcome ? OUTCOME_LABEL[y.outcome] : '—', finals: Object.entries(y.finals).map(([sid, g]) => ({ subject: subjectName(sid as SubjectId), grade: g ?? '—' })),
        homework: y.preCampaign ? '—' : `${open.done} entregues · ${open.late} atrasados · ${open.missing} não entregues`,
      };
    }),
    qualifications: s.qualifications.map((q) => ({ kind: q.kind === 'owl' ? 'N.O.M.' : 'N.I.E.M.', subject: subjectName(q.subjectId), grade: q.grade, year: q.startYear + 1 })),
    reports: s.reports.slice().reverse().map((r) => ({ id: r.id, title: r.title, when: formatShortDate(dateOf(r.at)), lines: r.lines })),
    library: {
      loans: activeLoans(s).map((l) => ({ id: l.bookId, title: BOOK_BY_ID.get(l.bookId)?.title ?? l.bookId, due: formatShortDate(dateOf(l.due)), overdue: l.due < now })),
      permissions: s.library.permissions.map((p) => `${BOOK_BY_ID.get(p.bookId)?.title ?? p.bookId} (assinada por ${p.by})`),
      catalog: LIBRARY_BOOKS.filter((b) => !b.restricted || hasPermission(s, b.id)).map((b) => ({
        id: b.id, title: b.title, author: b.author, subject: b.subjectId ? subjectName(b.subjectId) : 'Geral', quality: b.quality === 'excellent' ? 'excelente' : b.quality === 'good' ? 'boa' : 'básica',
        canBorrow: s.student.status === 'enrolled' && !activeLoans(s).some((l) => l.bookId === b.id),
      })),
      restrictedNote: 'A Seção Reservada não aparece no catálogo: só obras com autorização assinada por um professor.',
      lastSearch: s.library.searches.length ? { query: s.library.searches.at(-1)!.query, results: s.library.searches.at(-1)!.results.map((id) => BOOK_BY_ID.get(id)?.title ?? id) } : null,
    },
    houses: {
      standings: standings(s, sy).map((x) => ({ house: houseDef(x.house).name, points: x.points, mine: x.house === house })),
      ledger: s.points.ledger.filter((l) => l.startYear === sy && (l.studentId === 'self' || l.kind === 'aggregate')).slice(-30).reverse().map((l) => ({ when: formatShortDate(dateOf(l.at)), text: `${houseDef(l.house).name}: ${l.reason} (${l.authority})`, delta: l.delta })),
      cups: s.points.cups.map((cup) => ({ year: `${cup.startYear}–${cup.startYear + 1}`, winner: cup.winner ? houseDef(cup.winner).name : 'Empate: sem taça' })),
      mine: house ? { name: houseDef(house).name, values: houseDef(house).values.join(', '), commonRoom: houseDef(house).commonRoom, traditions: houseDef(house).traditions } : null,
      roles: s.roles.filter((r) => r.startYear === sy && (r.house === house || r.role === 'head-student')).map((r) => `${r.role === 'prefect' ? 'Monitor(a)' : 'Monitor(a)-chefe'}: ${r.holderName}`),
    },
    clubs: {
      available: CLUBS.filter((cl) => !cl.years.length || cl.years.includes(sy)).map((cl) => ({
        id: cl.id, name: cl.name, goal: cl.goal, entry: { open: 'Aberto', invite: 'Por convite', secret: 'Secreto', tryout: 'Por seleção' }[cl.entry],
        when: `${WEEKDAY_LABEL[cl.weekday]}, ${hm(cl.startMinute)}`, member: s.clubs.memberships.some((m) => m.clubId === cl.id && m.until === null), contract: cl.status === 'contract', note: cl.note,
      })).filter((cl) => cl.entry !== 'Secreto' || cl.member),
      created: s.clubs.created.map((cl) => ({ id: cl.id, name: cl.name, goal: cl.goal, status: cl.status === 'active' ? 'Ativo' : 'Encerrado' })),
    },
    history: {
      events: s.events.filter((e) => e.known).slice(-80).reverse().map((e) => ({ when: formatShortDate(dateOf(e.at)), text: e.text })),
      letters: s.letters.slice().reverse().map((l) => ({ id: l.id, title: l.title, from: l.from, when: formatDate(dateOf(l.at)), text: l.text, read: l.read })),
      violations: s.discipline.violations.slice(-40).reverse().map((v) => ({ when: formatShortDate(dateOf(v.at)), rule: RULE_BY_ID.get(v.ruleId)?.name ?? v.ruleId, discovered: v.discovered ? `Descoberta por ${v.discoveredBy || 'alguém da equipe'}` : 'Ninguém descobriu (até agora)', actions: v.actions.join(', ') || '—' })),
      detentions: s.discipline.detentions.slice(-20).reverse().map((d) => ({ when: formatMinute(d.at), task: d.task, by: d.by })),
      places: SCHOOL_PLACES.filter((p) => !p.hidden || s.places.discovered.includes(p.id)).map((p) => p.name),
    },
    config: s.config,
    versions: { curriculum: CURRICULUM_VERSION, rules: SCHOOL_RULES_VERSION },
  };
  return view;
}

function dateWeekday(m: number): number {
  return (((dayNumber(dateOf(m)) + 1) % 7) + 7) % 7;
}
const hm = (minuteOfDay: number) => formatTime(minuteOfDay);
const componentLabel = (c: string) => ({ theory: 'teórica', practical: 'prática', oral: 'oral', essay: 'redação' })[c] ?? c;
const kindLabel = (k: string) => ({ final: 'Prova final', owl: 'N.O.M.', newt: 'N.I.E.M.', class: 'Avaliação em aula' })[k] ?? k;

export { HOUSES };
export type { HouseId };
