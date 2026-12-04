/**
 * Comandos escolares do jogador (etapa 10). Puros: recebem a campanha e devolvem a campanha nova.
 *
 * Validação por esquema, idempotência por `operationId`, textos como dados. Toda mudança na agenda
 * passa pelos comandos temporais (`executeTimeCommand`); nada concede conhecimento, nota ou ponto
 * por texto. A IA só consulta (`AI_ALLOWED_SCHOOL_COMMANDS`).
 */
import { SchoolRules } from '@/data/rules/schoolRules';
import { BOOK_BY_ID } from '@/data/school/library';
import { CLUB_BY_ID, PREP_ITEMS } from '@/data/school/life';
import { PLACE_BY_ID } from '@/data/school/institution';
import { RULE_BY_ID } from '@/data/school/regulations';
import { ELECTIVE_SUBJECTS, CORE_SUBJECTS, practiceActivityId, studyActivityId, subjectDef, knowledgeSubjectOf, classActivityId, type SubjectId } from '@/data/school/subjects';
import { subjectsOfYear } from '@/data/school/curriculum';
import { hashRoll } from '@/engine/history/core';
import { executeTimeCommand } from '@/engine/time/commands';
import { dateOf, dayNumber, minuteOfDate, weekdayOfDayNumber, dateFromDayNumber, minuteOfDay } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import {
  AI_ALLOWED_SCHOOL_COMMANDS, schoolCommandSchema, type SchoolCommand, type SchoolCommandSource, type SchoolState,
} from '@/services/validation/schoolSchemas';
import type { TimeState } from '@/services/validation/timeSchemas';
import { atLeast, passes } from './assessment';
import { schoolCtxOf } from './context';
import { consequencesFor, detect, standingFrom } from './discipline';
import { institutionAt } from './institution';
import { canStudyUnit } from './learning';
import { borrowProblem, bookQuality, searchLibrary } from './library';
import { addPoints } from './points';
import { activeYear } from './simulate';
import { ELECTIVE_BLOCKS, conflictsAmong, groupFor, timetableFor } from './timetable';

export type SchoolCommandResult = { ok: true; campaign: CampaignRecord; result: unknown; message: string } | { ok: false; code: string; message: string };

const reject = (code: string, message: string): SchoolCommandResult => ({ ok: false, code, message });

function withSchool(c: CampaignRecord, s: SchoolState, time?: TimeState): CampaignRecord {
  return { ...c, state: { ...c.state, school: s, ...(time ? { time } : {}) } };
}

const remember = (s: SchoolState, opId: string): SchoolState => ({ ...s, processed: [...s.processed, `op:${opId}`].slice(-400) });

function event(s: SchoolState, at: number, kind: SchoolState['events'][number]['kind'], text: string, importance = 50): SchoolState {
  return { ...s, seq: s.seq + 1, events: [...s.events, { id: `se-${s.seq + 1}`, at, kind, text: text.slice(0, 400), importance, known: true }].slice(-400) };
}

/** Próximo dia útil às `minute` (a partir de amanhã). */
function nextWeekdayAt(now: number, minute: number): number {
  let dn = dayNumber(dateOf(now)) + 1;
  while (weekdayOfDayNumber(dn) === 0 || weekdayOfDayNumber(dn) === 6) dn++;
  return minuteOfDate(dateFromDayNumber(dn)) + minute;
}

function query(s: SchoolState, topic: Extract<SchoolCommand, { type: 'query' }>['topic']): unknown {
  const yr = activeYear(s);
  switch (topic) {
    case 'status':
      return { status: s.student.status, year: yr?.year ?? null, standing: s.student.standing };
    case 'grades':
      return s.years.map((y) => ({ year: y.year, finals: y.finals, outcome: y.outcome }));
    case 'points':
      return s.points.totals;
    case 'learning':
      return Object.keys(s.learning).length;
    case 'library':
      return s.library.loans.filter((l) => l.returned === null).map((l) => l.bookId);
    case 'clubs':
      return s.clubs.memberships.filter((m) => m.until === null).map((m) => m.clubId);
    default:
      return yr?.enrollments.map((e) => e.subjectId) ?? [];
  }
}

/** Optativas em choque sem alternativa válida (Vira-Tempo concedido pela direção). */
function electiveClash(list: readonly SubjectId[], s: SchoolState): string | null {
  if (s.student.timeTurner.status === 'granted') return null;
  for (const [block, subs] of Object.entries(ELECTIVE_BLOCKS)) {
    const hit = list.filter((x) => subs.includes(x));
    if (hit.length > 1) return `${hit.map((h) => subjectDef(h).name).join(', ')} acontecem no mesmo horário (${block}). Escolha uma delas, ou peça à direção uma alternativa (o Vira-Tempo nunca é automático).`;
  }
  return null;
}

export function executeSchoolCommand(c: CampaignRecord, raw: unknown, source: SchoolCommandSource = 'player'): SchoolCommandResult {
  const parsed = schoolCommandSchema.safeParse(raw);
  if (!parsed.success) return reject('invalid-command', `Comando inválido: ${parsed.error.issues[0]?.path.join('.') ?? ''} ${parsed.error.issues[0]?.message ?? ''}`.trim());
  const cmd = parsed.data;
  if (source === 'ai' && !(AI_ALLOWED_SCHOOL_COMMANDS as readonly string[]).includes(cmd.type)) return reject('forbidden-for-ai', 'O mestre narrativo só consulta a vida escolar.');
  const s0 = c.state.school;
  if (!s0) return reject('no-school', 'A vida escolar ainda não foi preparada.');
  if (cmd.type === 'query') return { ok: true, campaign: c, result: query(s0, cmd.topic), message: '' };
  if (s0.processed.includes(`op:${cmd.operationId}`)) return reject('duplicate-operation', 'Esta operação já foi processada.');
  if (c.state.time.advance?.status === 'running') return reject('advance-running', 'Aguarde o fim do avanço do tempo.');
  const now = c.state.time.clock.now;
  const ctx = schoolCtxOf(c);
  const inst = institutionAt(now, ctx.history, ctx.canon);
  const yr = activeYear(s0);
  let s = remember(s0, cmd.operationId);
  let time = c.state.time;
  let n = 0;
  const tcmd = (body: Record<string, unknown>): { ok: true; result: unknown } | { ok: false; message: string } => {
    const r = executeTimeCommand(time, { ...body, operationId: `${cmd.operationId}:t${++n}`.slice(0, 96) }, 'engine');
    if (!r.ok) return { ok: false, message: r.message };
    time = r.time;
    return { ok: true, result: r.result };
  };
  const baseline = (ids: string[]) => {
    const b = { ...s.routineBaseline };
    for (const id of ids) {
      const st = time.routines.find((r) => r.id === id)?.stats;
      if (st) b[id] = { done: st.done, missed: st.missed, minutes: st.minutes };
    }
    s = { ...s, routineBaseline: b };
  };
  const ok = (message: string, result: unknown = null): SchoolCommandResult => ({ ok: true, campaign: withSchool(c, s, time), result, message });

  switch (cmd.type) {
    case 'reply-letter': {
      if (s.student.status !== 'letter-received') return reject('no-letter', 'Não há carta de admissão aguardando resposta.');
      s = { ...s, student: { ...s.student, status: cmd.accept ? 'enrolled' : 'declined', replyAt: now } };
      s = event(s, now, 'enrollment', cmd.accept ? 'Resposta enviada: vaga em Hogwarts aceita.' : 'Resposta enviada: vaga em Hogwarts recusada. A escola segue existindo sem você.', 70);
      return ok(cmd.accept ? 'Matrícula confirmada. O ano letivo começa em 1º de setembro.' : 'Vaga recusada. Nenhuma matrícula será feita.');
    }
    case 'acquire-item': {
      const item = PREP_ITEMS.find((i) => i.id === cmd.itemId);
      if (!item) return reject('unknown-item', 'Item desconhecido na lista de materiais.');
      s = { ...s, student: { ...s.student, prep: { ...s.student.prep, [item.id]: { acquired: true, at: now, note: cmd.note } } } };
      return ok(`${item.label}: marcado como adquirido (custos e lojas: etapa 16).`);
    }
    case 'choose-electives': {
      if (!s.config.electiveSubjectsEnabled) return reject('disabled', 'Optativas desligadas na configuração da escola.');
      const list = [...new Set(cmd.subjects)];
      if (list.some((x) => !ELECTIVE_SUBJECTS.includes(x))) return reject('not-elective', 'Só disciplinas optativas podem ser escolhidas aqui.');
      const clash = electiveClash(list, s);
      if (clash) return reject('schedule-conflict', clash);
      s = { ...s, student: { ...s.student, electives: list } };
      if (yr && yr.year >= 3) {
        const offered = subjectsOfYear(yr.year);
        const enrollments = yr.enrollments.map((e) => (ELECTIVE_SUBJECTS.includes(e.subjectId) && !list.includes(e.subjectId) && e.status === 'active' ? { ...e, status: 'dropped' as const, reason: 'Optativa trocada' } : e));
        for (const sid of list) {
          if (!offered.includes(sid)) continue;
          if (yr.year >= 6) {
            const owl = s.qualifications.find((q) => q.kind === 'owl' && q.subjectId === sid);
            if (owl && !atLeast(owl.grade, inst.teachers[sid].profile.newtRequirement)) continue;
          }
          const cur = enrollments.find((e) => e.subjectId === sid);
          if (cur) cur.status = 'active';
          else enrollments.push({ subjectId: sid, level: yr.year >= 6 ? 'newt' : 'regular', since: now, status: 'active', reason: '' });
        }
        s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, enrollments } : y)) };
      }
      const few = list.length < 2 ? ' Atenção: a escola espera ao menos duas optativas a partir do 3º ano.' : '';
      s = event(s, now, 'enrollment', `Optativas escolhidas: ${list.map((x) => subjectDef(x).name).join(', ') || 'nenhuma'}.`);
      return ok(`Optativas registradas.${few}`);
    }
    case 'enroll-subject':
    case 'drop-subject': {
      if (!yr) return reject('no-year', 'Sem ano letivo em andamento.');
      const sid = cmd.subjectId;
      if (cmd.type === 'drop-subject') {
        const e = yr.enrollments.find((x) => x.subjectId === sid && x.status === 'active');
        if (!e) return reject('not-enrolled', 'Você não está matriculado nesta disciplina.');
        if (yr.year <= 5 && (CORE_SUBJECTS.includes(sid) || sid === 'flying')) return reject('mandatory', 'Disciplina obrigatória até o 5º ano: não pode ser trancada.');
        s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, enrollments: y.enrollments.map((x) => (x === e ? { ...x, status: 'dropped' as const, reason: cmd.reason } : x)) } : y)) };
        s = event(s, now, 'enrollment', `Disciplina trancada: ${subjectDef(sid).name}.`);
        return ok(`${subjectDef(sid).name} trancada. As aulas saem da agenda (a rotina fica pausada, nunca apagada).`);
      }
      if (!subjectsOfYear(yr.year).includes(sid)) return reject('not-offered', `${subjectDef(sid).name} não é oferecida no ${yr.year}º ano.`);
      if (yr.enrollments.some((x) => x.subjectId === sid && x.status === 'active')) return reject('already', 'Você já está matriculado.');
      if (yr.year >= 6) {
        const owl = s.qualifications.find((q) => q.kind === 'owl' && q.subjectId === sid);
        const req = inst.teachers[sid].profile.newtRequirement;
        if (owl && !atLeast(owl.grade, req)) return reject('requirement', `${inst.teachers[sid].name} só aceita no N.I.E.M. quem tirou ${req} ou mais no N.O.M. (seu resultado: ${owl.grade}).`);
      }
      if (ELECTIVE_SUBJECTS.includes(sid)) {
        const clash = electiveClash([...s.student.electives, sid], s);
        if (clash) return reject('schedule-conflict', clash);
        s = { ...s, student: { ...s.student, electives: [...new Set([...s.student.electives, sid])] } };
      }
      const cur = yr.enrollments.find((x) => x.subjectId === sid);
      const enrollments = cur ? yr.enrollments.map((x) => (x === cur ? { ...x, status: 'active' as const, since: now } : x)) : [...yr.enrollments, { subjectId: sid, level: yr.year >= 6 ? ('newt' as const) : ('regular' as const), since: now, status: 'active' as const, reason: '' }];
      s = { ...s, years: s.years.map((y) => (y === yr ? { ...y, enrollments } : y)) };
      s = event(s, now, 'enrollment', `Matrícula em ${subjectDef(sid).name}.`);
      return ok(`Matrícula em ${subjectDef(sid).name} registrada.`);
    }
    case 'request-time-turner': {
      if (!yr || yr.year < SchoolRules.timeTurner.fromYear) return reject('not-eligible', `Só a partir do ${SchoolRules.timeTurner.fromYear}º ano.`);
      if (s.student.timeTurner.status === 'granted') return reject('already', 'A direção já concedeu uma alternativa de horário.');
      const prev = s.years.find((y) => y.startYear === yr.startYear - 1);
      const finals = Object.values(prev?.finals ?? {});
      const high = finals.length > 0 && finals.every((g) => atLeast(g, 'E'));
      const clean = s.discipline.violations.filter((v) => v.discovered).length <= SchoolRules.timeTurner.maxViolations;
      const head = inst.heads[ctx.self.house ?? 'gryffindor']?.name ?? inst.headmaster?.name ?? 'Direção';
      const reasons: string[] = [];
      if (!high) reasons.push(prev && !prev.preCampaign ? 'as notas do ano anterior não foram todas E ou O' : 'não há notas registradas que sustentem o pedido');
      if (!clean) reasons.push('há infrações descobertas no histórico');
      const granted = reasons.length === 0;
      s = { ...s, student: { ...s.student, timeTurner: { status: granted ? 'granted' : 'denied', at: now, by: head, reason: granted ? 'Notas altas e conduta limpa; uso restrito aos estudos.' : reasons.join('; ') } } };
      s = event(s, now, 'enrollment', granted ? `${head} concedeu uma alternativa para cursar disciplinas em choque (uso restrito, sob sigilo).` : `${head} negou o pedido: ${reasons.join('; ')}.`, 65);
      return ok(granted ? 'Pedido aceito pela direção (nunca automático).' : `Pedido negado: ${reasons.join('; ')}.`, { granted });
    }
    case 'define-method': {
      if (!s.config.personalizedStudyMethods) return reject('disabled', 'Métodos personalizados desligados na configuração.');
      if (s.methods.length >= 20) return reject('too-many', 'Limite de métodos atingido.');
      const m = { id: `mt-${s.seq + 1}`, name: cmd.name, steps: cmd.steps, createdAt: now, hours: 0, gainT: 0, gainP: 0 };
      s = { ...s, seq: s.seq + 1, methods: [...s.methods, m] };
      return ok(`Método “${cmd.name}” criado. A eficiência será MEDIDA pelo uso real.`, m);
    }
    case 'create-study-plan': {
      if (!s.config.independentStudyEnabled) return reject('disabled', 'Estudo independente desligado na configuração.');
      if (s.studyPlans.filter((p) => p.status !== 'ended').length >= 12) return reject('too-many', 'Limite de planos de estudo ativos.');
      if ((cmd.target === 'unit' || cmd.target === 'advanced') && cmd.unitId) {
        const chk = canStudyUnit(s.learning, cmd.unitId, s.config.advancedStudyAllowed);
        if (!chk.ok) return reject('prerequisites', chk.reason);
      }
      if (cmd.target === 'advanced' && !s.config.advancedStudyAllowed) return reject('disabled', 'Estudo antecipado desligado na configuração.');
      const book = cmd.bookId ? BOOK_BY_ID.get(cmd.bookId) : undefined;
      if (cmd.bookId && !book) return reject('unknown-book', 'Livro inexistente.');
      if (book?.restricted && !s.library.permissions.some((p) => p.bookId === book.id)) return reject('restricted', 'Livro da Seção Reservada: peça autorização a um professor.');
      const method = cmd.methodId ? s.methods.find((m) => m.id === cmd.methodId) : undefined;
      if (cmd.methodId && !method) return reject('unknown-method', 'Método inexistente.');
      // Parcela de prática: pelo método (passos de prática) ou pelo modo escolhido.
      const practiceShare = method
        ? method.steps.filter((x) => x.kind === 'practice').reduce((a, x) => a + x.minutes, 0) / Math.max(1, method.steps.filter((x) => x.kind !== 'rest').reduce((a, x) => a + x.minutes, 0))
        : cmd.mode === 'practice' ? 1 : cmd.mode === 'theory' ? 0 : 0.5;
      const pMin = Math.round((cmd.minutes * practiceShare) / 5) * 5;
      const tMin = cmd.minutes - pMin;
      const parts: Array<{ activityId: string; minutes: number; start: number; label: string }> = [];
      if (tMin >= 15) parts.push({ activityId: studyActivityId(cmd.subjectId), minutes: tMin, start: cmd.startMinute, label: 'estudo' });
      if (pMin >= 15) parts.push({ activityId: practiceActivityId(cmd.subjectId), minutes: pMin, start: Math.min(1439, cmd.startMinute + (tMin >= 15 ? tMin : 0)), label: 'prática' });
      if (!parts.length) return reject('too-short', 'Duração curta demais para o plano.');
      const name = `${method ? method.name : 'Estudo'}: ${subjectDef(cmd.subjectId).name}`.slice(0, 70);
      const quality = bookQuality(book);
      const routines = parts.map((p) => ({
        name: `${name} (${p.label})`.slice(0, 80), description: `Plano de estudo ${cmd.target}.`, category: p.label === 'estudo' ? ('study' as const) : ('training' as const), activityId: p.activityId,
        recurrence: { pattern: { kind: 'weekdays' as const, days: [...new Set(cmd.weekdays)].sort() }, academic: 'any' as const, seasons: [] },
        timing: { kind: 'flexible' as const, preferredStart: p.start, windowStart: Math.max(0, p.start - 120), windowEnd: Math.min(1440, p.start + p.minutes + 180), minUsefulMinutes: Math.min(p.minutes, 30), divisible: false },
        durationMinutes: p.minutes, intensity: 'moderate' as const, priority: 'high' as const,
        training: { quality, guidance: 'none' as const, resources: book ? ('good' as const) : ('basic' as const), environment: 'normal' as const, methodId: null, subject: knowledgeSubjectOf(cmd.subjectId) },
        conflict: 'reschedule' as const, onConditionFail: 'postpone' as const,
      }));
      const r = tcmd({ type: 'add-routines', characterId: c.protagonistId, routines });
      if (!r.ok) return reject('time-refused', r.message);
      const ids = (r.result as { created: string[] }).created;
      baseline(ids);
      const plan = {
        id: `sp-${s.seq + 1}`, routineIds: ids, subjectId: cmd.subjectId, target: cmd.target, unitId: cmd.unitId, methodId: cmd.methodId, bookId: cmd.bookId, createdAt: now, status: 'active' as const,
        label: name,
      };
      s = { ...s, seq: s.seq + 1, studyPlans: [...s.studyPlans, plan].slice(-40) };
      s = event(s, now, 'study', `Plano de estudo criado: ${name} (${cmd.weekdays.length}× por semana, ${cmd.minutes} min).`, 40);
      return ok('Plano de estudo criado como rotina permanente. Pausá-lo nunca o retoma sozinho.', plan);
    }
    case 'set-study-plan': {
      const plan = s.studyPlans.find((p) => p.id === cmd.planId);
      if (!plan) return reject('unknown-plan', 'Plano inexistente.');
      if (plan.status === 'ended') return reject('ended', 'Plano encerrado.');
      if (plan.status === cmd.status) return reject('same', 'O plano já está neste estado.');
      const to = cmd.status === 'ended' ? 'completed' : cmd.status;
      for (const id of plan.routineIds) {
        const r = time.routines.find((x) => x.id === id);
        if (!r || r.status === to || r.status === 'abandoned' || r.status === 'completed') continue;
        const res = tcmd({ type: 'set-routine-status', routineId: id, status: to, reason: 'Plano de estudo' });
        if (!res.ok) return reject('time-refused', res.message);
      }
      s = { ...s, studyPlans: s.studyPlans.map((p) => (p.id === plan.id ? { ...p, status: cmd.status } : p)) };
      return ok(cmd.status === 'paused' ? 'Plano pausado: só volta quando você retomar.' : cmd.status === 'active' ? 'Plano retomado.' : 'Plano encerrado (histórico preservado).');
    }
    case 'library-search': {
      const r = searchLibrary(s, cmd.query);
      s = { ...s, library: { ...s.library, searches: [...s.library.searches, { at: now, query: cmd.query, results: r.books.map((b) => b.id).slice(0, 20) }].slice(-10) } };
      return ok(r.books.length ? `${r.books.length} obra(s) encontrada(s).${r.restrictedHidden ? ' Há também obras da Seção Reservada sobre o tema (exigem autorização).' : ''}` : r.restrictedHidden ? 'Nada no acervo aberto; há obras reservadas sobre o tema (exigem autorização).' : 'Nada encontrado.', { books: r.books.map((b) => b.id), restrictedHidden: r.restrictedHidden });
    }
    case 'borrow-book': {
      const problem = borrowProblem(s, cmd.bookId);
      if (problem) return reject('cannot-borrow', problem);
      const due = now + SchoolRules.library.loanDays * 1440;
      s = { ...s, library: { ...s.library, loans: [...s.library.loans, { bookId: cmd.bookId, at: now, due, returned: null }].slice(-200) } };
      return ok(`Empréstimo registrado até ${dateOf(due).day}/${dateOf(due).month}.`);
    }
    case 'return-book': {
      const loan = s.library.loans.find((l) => l.bookId === cmd.bookId && l.returned === null);
      if (!loan) return reject('not-borrowed', 'Este livro não está com você.');
      const late = now > loan.due;
      s = { ...s, library: { ...s.library, loans: s.library.loans.map((l) => (l === loan ? { ...l, returned: now } : l)) } };
      return ok(late ? 'Livro devolvido com atraso (a bibliotecária anotou).' : 'Livro devolvido.');
    }
    case 'request-permission': {
      const book = BOOK_BY_ID.get(cmd.bookId);
      if (!book?.restricted) return reject('not-restricted', 'Este livro não exige autorização.');
      const teacher = Object.values(inst.teachers).find((t) => t.id === cmd.teacherId);
      if (!teacher) return reject('unknown-teacher', 'Professor não está na escola nesta época.');
      if (s.library.permissions.some((p) => p.bookId === book.id)) return reject('already', 'Você já tem autorização para este livro.');
      const y = yr?.year ?? 0;
      const lenient = teacher.id === 'char.gilderoy-lockhart';
      const roll = hashRoll(c.seed, 'perm', cmd.operationId, book.id);
      const chance = lenient ? 0.95 : Math.max(0.05, teacher.profile.availability * 0.6 + (y >= 5 ? 0.25 : 0) - (s.student.standing !== 'good' ? 0.3 : 0) - teacher.profile.strictness / 400);
      const granted = roll < chance && (lenient || y >= 3);
      s = event(s, now, 'library', granted ? `${teacher.name} assinou a autorização para “${book.title}”.` : `${teacher.name} recusou a autorização para um livro reservado.`, 45);
      if (granted) s = { ...s, library: { ...s.library, permissions: [...s.library.permissions, { bookId: book.id, by: teacher.name, at: now }].slice(-60) } };
      return ok(granted ? 'Autorização concedida.' : 'Autorização recusada.', { granted });
    }
    case 'ask-teacher-help': {
      const t = inst.teachers[cmd.subjectId];
      if (!yr) return reject('no-year', 'Sem ano letivo em andamento.');
      const accept = hashRoll(c.seed, 'help', cmd.operationId) < Math.max(0.1, t.profile.availability);
      if (!accept) {
        s = event(s, now, 'study', `${t.name} não tinha horário para orientação desta vez.`, 30);
        return ok(`${t.name} recusou por falta de horário. Tente outro dia ou outro professor.`, { accepted: false });
      }
      const start = cmd.start && cmd.start > now ? cmd.start : nextWeekdayAt(now, 17 * 60);
      const r = tcmd({
        type: 'create-appointment', characterId: c.protagonistId,
        appointment: { title: `Orientação com ${t.name}`.slice(0, 100), category: 'meeting', activityId: classActivityId(cmd.subjectId), start, durationMinutes: 45, locationId: 'hogwarts', priority: 'high', fixed: true, secondary: false, execution: 'auto', interruption: 'relevant', intensity: 'moderate', notes: `Disciplina: ${subjectDef(cmd.subjectId).name}` },
      });
      if (!r.ok) return reject('time-refused', r.message);
      s = event(s, now, 'study', `${t.name} marcou uma orientação de ${subjectDef(cmd.subjectId).name}.`, 40);
      return ok(`Orientação marcada para ${dateOf(start).day}/${dateOf(start).month} às ${Math.floor(minuteOfDay(start) / 60)}h.`, { accepted: true, start });
    }
    case 'commit-violation': {
      const rule = RULE_BY_ID.get(cmd.ruleId);
      if (!rule || !inst.rules.some((r) => r.id === rule.id)) return reject('unknown-rule', 'Regra inexistente ou fora de vigor nesta época.');
      const vid = `vl-${s.seq + 1}`;
      const m = minuteOfDay(now);
      const d = detect({ seed: c.seed, violationId: `${vid}:${cmd.operationId}`, rule, stealth: cmd.stealth, perception: ctx.self.attrs.perception ?? 0, night: m >= 21 * 60 || m < 6 * 60, inst });
      let violation = { id: vid, at: now, ruleId: rule.id, place: rule.place, witnesses: d.witnesses, evidence: d.evidence, discovered: d.discovered, discoveredAt: d.discovered ? now : null, discoveredBy: d.by?.name ?? '', actions: [] as string[], pointsLost: 0, note: cmd.note };
      s = { ...s, seq: s.seq + 1 };
      if (d.discovered) {
        const prior = s.discipline.violations.filter((v) => v.discovered).length;
        const q = consequencesFor(rule.id, prior, c.seed, vid);
        violation = { ...violation, actions: q.actions, pointsLost: s.config.housePointsEnabled && ctx.self.house ? q.points : 0 };
        if (violation.pointsLost && ctx.self.house) s = addPoints(s, { at: now, house: ctx.self.house, delta: -q.points, authority: d.by?.name ?? 'Equipe', reason: `Infração: ${rule.name}`, studentId: 'self', kind: 'violation', startYear: yr?.startYear ?? dateOf(now).year });
        const warnings = s.discipline.warnings + (q.warning ? 1 : 0);
        let detentions = s.discipline.detentions;
        if (q.detention) {
          const start = nextWeekdayAt(now, 19 * 60);
          const r = tcmd({ type: 'create-appointment', characterId: c.protagonistId, appointment: { title: `Detenção: ${q.task}`.slice(0, 100), category: 'other', activityId: 'detention', start, durationMinutes: 120, locationId: 'hogwarts', priority: 'mandatory', fixed: true, secondary: false, execution: 'auto', interruption: 'important', intensity: 'moderate', notes: '' } });
          const apId = r.ok ? (r.result as { appointment: { id: string } }).appointment.id : null;
          detentions = [...detentions, { id: `dt-${s.seq + 1}`, at: start, appointmentId: apId, task: q.task, by: d.by?.name ?? 'Equipe', violationId: vid }].slice(-200);
        }
        s = { ...s, discipline: { ...s.discipline, warnings, lettersHome: s.discipline.lettersHome + (q.letterHome ? 1 : 0), detentions }, student: { ...s.student, standing: standingFrom(warnings) } };
        if (q.letterHome) s = { ...s, seq: s.seq + 1, letters: [...s.letters, { id: `lt-${s.seq + 1}`, at: now, from: d.by?.name ?? 'Direção da casa', kind: 'discipline' as const, title: 'Carta aos responsáveis', text: `Comunicamos uma infração (${rule.name}) e as medidas tomadas.`, read: false }].slice(-200) };
        s = event(s, now, 'discipline', `Infração descoberta por ${d.by?.name ?? 'alguém da equipe'}: ${rule.name}. Medidas: ${q.actions.join(', ')}.`, 65);
      }
      s = { ...s, discipline: { ...s.discipline, violations: [...s.discipline.violations, violation].slice(-300) } };
      return ok(d.discovered ? `Você foi visto(a). Consequências: ${violation.actions.join(', ')}.` : 'Ninguém percebeu — por enquanto, só você sabe.', { discovered: d.discovered, chance: d.chance });
    }
    case 'explore': {
      const place = PLACE_BY_ID.get(cmd.placeId);
      if (!place) return reject('unknown-place', 'Lugar desconhecido.');
      if (place.hidden && !s.places.discovered.includes(place.id)) {
        const found = hashRoll(c.seed, 'explore', place.id, cmd.operationId) < Math.min(0.6, 0.1 + (ctx.self.attrs.perception ?? 0) / 40);
        if (!found) return ok('Você procura, mas não encontra nada de diferente desta vez.', { found: false });
        s = { ...s, places: { discovered: [...s.places.discovered, place.id].slice(-60) } };
        s = event(s, now, 'institution', `Descoberta: ${place.name}.`, 55);
        return ok(`Você encontrou: ${place.name}.`, { found: true });
      }
      if (place.ruleId && (place.access === 'forbidden' || place.access === 'restricted' || place.access === 'staff' || place.access === 'prefects'))
        return ok(`Entrar em ${place.name} viola a regra “${RULE_BY_ID.get(place.ruleId)?.name ?? place.ruleId}”. Para tentar mesmo assim, declare a infração.`, { rule: place.ruleId });
      if (!s.places.discovered.includes(place.id)) s = { ...s, places: { discovered: [...s.places.discovered, place.id].slice(-60) } };
      return ok(`${place.name}: ${place.description}`);
    }
    case 'join-club':
    case 'leave-club': {
      if (!s.config.schoolClubsEnabled) return reject('disabled', 'Clubes desligados na configuração.');
      const def = CLUB_BY_ID.get(cmd.clubId);
      const created = s.clubs.created.find((x) => x.id === cmd.clubId);
      if (!def && !created) return reject('unknown-club', 'Clube inexistente.');
      const mem = s.clubs.memberships.find((m) => m.clubId === cmd.clubId && m.until === null);
      if (cmd.type === 'leave-club') {
        if (!mem) return reject('not-member', 'Você não participa deste clube.');
        if (mem.routineId) {
          const r = time.routines.find((x) => x.id === mem.routineId);
          if (r && r.status === 'active') tcmd({ type: 'set-routine-status', routineId: mem.routineId, status: 'paused', reason: 'Saiu do clube' });
        }
        s = { ...s, clubs: { ...s.clubs, memberships: s.clubs.memberships.map((m) => (m === mem ? { ...m, until: now } : m)) } };
        return ok('Você saiu do clube (a rotina das reuniões foi pausada).');
      }
      if (mem) return reject('already', 'Você já participa.');
      if (s.student.status !== 'enrolled') return reject('not-student', 'Clubes são para estudantes matriculados.');
      const sy = dateOf(now).month >= 9 ? dateOf(now).year : dateOf(now).year - 1;
      if (def) {
        if (def.status === 'contract') return reject('contract', `${def.name}: ${def.note}`);
        if (def.years.length && !def.years.includes(sy)) return reject('not-now', `${def.name} não existe neste ano letivo.`);
        if (def.entry === 'secret') return reject('invite-only', 'Grupo secreto: só entra quem for convidado por quem já participa (pela vida social).');
        if (def.entry === 'invite') {
          const best = s.years.flatMap((y) => Object.values(y.finals)).filter((g) => g === 'O').length;
          if (best < 1) return reject('invite-only', `${def.name}: só por convite do professor, pelos critérios dele (ainda não houve convite).`);
        }
        if (s.institution.measures.some((x) => /Decretos/.test(x)) && def.socialGroupId === null && def.entry === 'open') return reject('decree', 'Decretos educacionais em vigor: grupos estudantis precisam de autorização da Alta Inquisidora.');
      }
      const c2 = def ?? { name: created!.name, weekday: created!.weekday, startMinute: created!.startMinute, minutes: created!.minutes, activityId: created!.activityId };
      const r = tcmd({
        type: 'create-routine', characterId: c.protagonistId,
        routine: {
          name: `Clube: ${c2.name}`.slice(0, 80), description: 'Reunião semanal do clube.', category: 'social', activityId: c2.activityId,
          recurrence: { pattern: { kind: 'weekdays', days: [c2.weekday] }, academic: 'term', seasons: [] }, timing: { kind: 'fixed', start: c2.startMinute },
          durationMinutes: c2.minutes, intensity: 'moderate', priority: 'normal', locationIds: ['hogwarts'], conflict: 'skip', onConditionFail: 'postpone',
        },
      });
      if (!r.ok) return reject('time-refused', r.message);
      const rid = (r.result as { created: string[] }).created[0] ?? null;
      if (rid) baseline([rid]);
      s = { ...s, clubs: { ...s.clubs, memberships: [...s.clubs.memberships, { clubId: cmd.clubId, since: now, until: null, routineId: rid, role: 'member' as const }].slice(-40) } };
      s = event(s, now, 'club', `Entrou no clube: ${c2.name}.`, 40);
      return ok(`Bem-vindo(a) ao ${c2.name}. Reuniões entram na agenda como rotina.`);
    }
    case 'create-club': {
      if (!s.config.schoolClubsEnabled) return reject('disabled', 'Clubes desligados na configuração.');
      if (s.student.status !== 'enrolled') return reject('not-student', 'Só estudantes matriculados criam clubes.');
      const sponsor = Object.values(inst.teachers).find((t) => t.id === cmd.sponsorId) ?? (inst.headmaster?.id === cmd.sponsorId ? { id: inst.headmaster.id, name: inst.headmaster.name, profile: { availability: 0.5 } } : null);
      if (!sponsor) return reject('no-sponsor', 'Escolha um professor da escola como responsável.');
      if (s.institution.measures.some((x) => /Decretos/.test(x))) return reject('decree', 'Decretos educacionais em vigor: a Alta Inquisidora não autoriza novos grupos.');
      const ok2 = hashRoll(c.seed, 'club', cmd.operationId) < Math.max(0.2, sponsor.profile.availability);
      if (!ok2) return reject('denied', `${sponsor.name} não aceitou ser responsável pelo clube agora.`);
      const id = `club.custom-${s.seq + 1}`;
      const club = { id, name: cmd.name, goal: cmd.goal, sponsorId: sponsor.id, sponsorName: sponsor.name, weekday: cmd.weekday, startMinute: cmd.startMinute, minutes: cmd.minutes, activityId: cmd.activityId, createdAt: now, members: ['self'], status: 'active' as const };
      s = { ...s, seq: s.seq + 1, clubs: { ...s.clubs, created: [...s.clubs.created, club].slice(-20) } };
      const r = tcmd({
        type: 'create-routine', characterId: c.protagonistId,
        routine: {
          name: `Clube: ${cmd.name}`.slice(0, 80), description: cmd.goal, category: 'social', activityId: cmd.activityId,
          recurrence: { pattern: { kind: 'weekdays', days: [cmd.weekday] }, academic: 'term', seasons: [] }, timing: { kind: 'fixed', start: cmd.startMinute },
          durationMinutes: cmd.minutes, intensity: 'moderate', priority: 'normal', locationIds: ['hogwarts'], conflict: 'skip', onConditionFail: 'postpone',
        },
      });
      if (!r.ok) return reject('time-refused', r.message);
      const rid = (r.result as { created: string[] }).created[0] ?? null;
      if (rid) baseline([rid]);
      s = { ...s, clubs: { ...s.clubs, memberships: [...s.clubs.memberships, { clubId: id, since: now, until: null, routineId: rid, role: 'founder' as const }].slice(-40) } };
      s = event(s, now, 'club', `Clube fundado: ${cmd.name} (responsável: ${sponsor.name}).`, 55);
      return ok(`Clube “${cmd.name}” criado com ${sponsor.name} como responsável.`, club);
    }
    case 'career-interest':
      s = { ...s, career: { ...s.career, interests: cmd.careers.slice(0, 8) } };
      return ok('Interesses de carreira registrados (orientação vocacional no 5º ano).');
    case 'mark-letter-read':
      if (!s.letters.some((l) => l.id === cmd.letterId)) return reject('unknown-letter', 'Carta inexistente.');
      s = { ...s, letters: s.letters.map((l) => (l.id === cmd.letterId ? { ...l, read: true } : l)) };
      return ok('Carta marcada como lida.');
    case 'set-config':
      s = { ...s, config: { ...s.config, ...cmd.patch } };
      return ok('Configuração da escola atualizada.');
    case 'request-transfer':
      return reject('contract', 'Transferências entre escolas são contrato desta etapa (pedido registrado em versões futuras).');
  }
  void passes;
  void groupFor;
  void timetableFor;
  void conflictsAmong;
  return reject('unknown', 'Comando não tratado.');
}
