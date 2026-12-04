/**
 * Grade horária de Hogwarts (etapa 10, §73–§80). Pura e determinística.
 *
 * Cada turma (ano + disciplina + grupo de casas) recebe UM período fixo em dois dias da semana —
 * o que permite que a aula vire uma única rotina permanente do motor temporal (etapa 4). A grade é
 * resolvida por busca com retrocesso respeitando três restrições duras:
 *  - nenhuma casa tem duas aulas no mesmo horário dentro do mesmo ano;
 *  - nenhum professor (disciplina) dá duas aulas ao mesmo tempo;
 *  - as optativas (turma única com as quatro casas) não colidem com nenhuma aula obrigatória do ano.
 *
 * Choques DELIBERADOS (regra de design, documentada): Aritmancia, Adivinhação e Estudos dos Trouxas
 * dividem o mesmo bloco de horário. Cursar mais de uma delas exige alternativa válida (Vira-Tempo
 * concedido pela direção), nunca automática.
 */
import { hashRoll } from '@/engine/history/core';
import { hogwartsCalendar, type AcademicCalendar } from '@/engine/time/academic';
import { dayNumber, dateFromDayNumber, weekdayOfDayNumber, type WorldDate } from '@/engine/time/calendar';
import { SchoolRules } from '@/data/rules/schoolRules';
import { subjectsOfYear } from '@/data/school/curriculum';
import { ELECTIVE_SUBJECTS, type SubjectId } from '@/data/school/subjects';
import { HOUSE_IDS } from '@/types/creationEnums';

export type HouseId = (typeof HOUSE_IDS)[number];

export interface ClassSlot {
  /** Dia da semana (0 = domingo). */
  day: number;
  /** Minuto do dia. */
  start: number;
}

export interface ClassGroup {
  /** `<ano>:<disciplina>:<grupo>` — estável para a mesma grade. */
  id: string;
  year: number;
  subjectId: SubjectId;
  houses: HouseId[];
  /** Encontros semanais (dois nas diurnas; um à noite em Astronomia). */
  slots: ClassSlot[];
  minutes: number;
  level: 'regular' | 'newt';
  /** Bloco de optativas com choque deliberado (quando houver). */
  block: string | null;
}

export interface Timetable {
  startYear: number;
  groups: ClassGroup[];
  /** Nós visitados pelo resolvedor das optativas (métrica real de desempenho). */
  nodes: number;
}

/**
 * Pares de horários (15 pares cobrem os 30 horários diurnos da semana, sempre em dias diferentes).
 * Montagem: em cada dupla de períodos (p, p+1) há cinco pares.
 */
function slotPairs(): [ClassSlot, ClassSlot][] {
  const per = SchoolRules.timetable.periods;
  const S = (day: number, p: number): ClassSlot => ({ day, start: per[p]! });
  const out: [ClassSlot, ClassSlot][] = [];
  for (let p = 0; p < per.length; p += 2) {
    out.push([S(1, p), S(3, p)], [S(2, p), S(4, p)], [S(5, p), S(1, p + 1)], [S(3, p + 1), S(5, p + 1)], [S(2, p + 1), S(4, p + 1)]);
  }
  return out;
}

/** Grupos de casas: as duas turmas de cada disciplina obrigatória (1º–5º anos). */
const PAIRS = {
  A: [['gryffindor', 'slytherin'], ['ravenclaw', 'hufflepuff']],
  B: [['gryffindor', 'hufflepuff'], ['ravenclaw', 'slytherin']],
  C: [['gryffindor', 'ravenclaw'], ['hufflepuff', 'slytherin']],
} as const satisfies Record<string, readonly (readonly HouseId[])[]>;
/**
 * Blocos de professores: as duas disciplinas de um bloco usam os MESMOS dois pares de horários,
 * trocando as turmas (enquanto uma turma está em Poções, a outra está em Transfiguração).
 */
const TEACHER_BLOCKS: Record<'A' | 'B' | 'C', [SubjectId, SubjectId]> = { A: ['potions', 'transfiguration'], B: ['herbology', 'dada'], C: ['charms', 'history'] };
/** Primeiro par usado por bloco no 1º ano (avança dois pares por ano; ver docs/SCHOOL_SCHEDULE.md). */
const BLOCK_OFFSET = { A: 0, B: 10, C: 5 } as const;
/** N.I.E.M. (6º e 7º): pares livres de cada professor (índices). */
const NEWT_PAIRS: Partial<Record<SubjectId, [number, number]>> = {
  potions: [10, 12], transfiguration: [11, 13], herbology: [5, 7], dada: [6, 8], charms: [0, 2], history: [1, 3],
};
/** Bloco de optativas com choque deliberado. */
export const ELECTIVE_BLOCKS: Record<string, SubjectId[]> = { 'bloco-1': ['arithmancy', 'divination', 'muggle-studies'] };
const blockOf = (s: SubjectId): string | null => Object.entries(ELECTIVE_BLOCKS).find(([, l]) => l.includes(s))?.[0] ?? null;

function solve(startYear: number): Timetable {
  // Permutação determinística dos pares por ano letivo: a estrutura (e as garantias) não muda.
  const base = slotPairs();
  const order = base.map((_, i) => i).sort((a, b) => hashRoll('tt', String(startYear), String(a)) - hashRoll('tt', String(startYear), String(b)));
  const pair = (i: number) => base[order[((i % 15) + 15) % 15]!]!;
  const groups: ClassGroup[] = [];
  const used = new Map<number, Set<number>>(); // ano → pares ocupados
  const teacherUsed = new Map<SubjectId, Set<number>>();
  const take = (year: number, idx: number, subjects: SubjectId[]) => {
    (used.get(year) ?? used.set(year, new Set()).get(year)!).add(((idx % 15) + 15) % 15);
    for (const s of subjects) (teacherUsed.get(s) ?? teacherUsed.set(s, new Set()).get(s)!).add(((idx % 15) + 15) % 15);
  };
  const add = (year: number, subjectId: SubjectId, houses: readonly HouseId[], idx: number, key: string, block: string | null = null) =>
    groups.push({ id: `${year}:${subjectId}:${key}`, year, subjectId, houses: [...houses], slots: [...pair(idx)], minutes: SchoolRules.timetable.periodMinutes, level: year >= 6 ? 'newt' : 'regular', block });

  for (let year = 1; year <= 5; year++) {
    const k = year - 1;
    for (const b of ['A', 'B', 'C'] as const) {
      const [s1, s2] = TEACHER_BLOCKS[b];
      const [g0, g1] = PAIRS[b];
      const i0 = BLOCK_OFFSET[b] + 2 * k;
      const i1 = i0 + 1;
      add(year, s1, g0, i0, '0');
      add(year, s2, g1, i0, '1');
      add(year, s1, g1, i1, '1');
      add(year, s2, g0, i1, '0');
      take(year, i0, [s1, s2]);
      take(year, i1, [s1, s2]);
    }
  }
  for (const year of [6, 7]) {
    for (const [s, idx] of Object.entries(NEWT_PAIRS) as [SubjectId, [number, number]][]) {
      const i = idx[year - 6]!;
      add(year, s, HOUSE_IDS, i, 'all');
      take(year, i, [s]);
    }
  }
  // Voo (1º ano, uma instrutora) e optativas (3º–7º): busca pequena nos pares livres.
  type Need = { year: number; subjects: SubjectId[]; houses: readonly HouseId[]; key: string; block: string | null };
  const needs: Need[] = [
    { year: 1, subjects: ['flying'], houses: PAIRS.A[0], key: '0', block: null },
    { year: 1, subjects: ['flying'], houses: PAIRS.A[1], key: '1', block: null },
  ];
  for (let year = 3; year <= 7; year++) {
    const offered = subjectsOfYear(year).filter((s) => ELECTIVE_SUBJECTS.includes(s));
    const blocks = new Set<string>();
    for (const s of offered) {
      const b = blockOf(s);
      if (b) {
        if (blocks.has(b)) continue;
        blocks.add(b);
        needs.push({ year, subjects: (ELECTIVE_BLOCKS[b] ?? []).filter((x) => offered.includes(x)), houses: HOUSE_IDS, key: 'all', block: b });
      } else needs.push({ year, subjects: [s], houses: HOUSE_IDS, key: 'all', block: null });
    }
  }
  const pick: number[] = needs.map(() => -1);
  let nodes = 0;
  const free = (n: Need, i: number) => !used.get(n.year)?.has(i) && n.subjects.every((s) => !teacherUsed.get(s)?.has(i));
  const rec = (j: number): boolean => {
    if (j >= needs.length) return true;
    if (++nodes > 200_000) return false;
    const n = needs[j]!;
    for (let t = 0; t < 15; t++) {
      const i = (t + j * 4 + n.year) % 15;
      if (!free(n, i)) continue;
      take(n.year, i, n.subjects);
      pick[j] = i;
      if (rec(j + 1)) return true;
      used.get(n.year)!.delete(i);
      for (const s of n.subjects) teacherUsed.get(s)!.delete(i);
    }
    return false;
  };
  if (!rec(0)) throw new Error(`Grade horária sem solução para ${startYear} (${nodes} nós).`);
  needs.forEach((n, j) => {
    for (const s of n.subjects) add(n.year, s, n.houses, pick[j]!, n.key, n.block);
  });
  // Astronomia: à noite, as quatro casas juntas, uma noite por semana diferente para cada ano.
  for (let year = 1; year <= 7; year++) {
    groups.push({ id: `${year}:astronomy:all`, year, subjectId: 'astronomy', houses: [...HOUSE_IDS], slots: [{ day: ((year - 1) % 5) + 1, start: SchoolRules.timetable.astronomyStart }], minutes: SchoolRules.timetable.astronomyMinutes, level: year >= 6 ? 'newt' : 'regular', block: null });
  }
  groups.sort((a, b) => a.year - b.year || a.subjectId.localeCompare(b.subjectId) || a.id.localeCompare(b.id));
  return { startYear, groups, nodes };
}

const CACHE = new Map<number, Timetable>();
/** Grade do ano letivo que começa em `startYear` (em cache; mesma entrada, mesma grade). */
export function timetableFor(startYear: number): Timetable {
  let t = CACHE.get(startYear);
  if (!t) {
    t = solve(startYear);
    if (CACHE.size > 12) CACHE.clear();
    CACHE.set(startYear, t);
  }
  return t;
}

/** Turma de um estudante numa disciplina (ano + casa). */
export function groupFor(tt: Timetable, year: number, house: HouseId | null, subjectId: SubjectId): ClassGroup | null {
  const list = tt.groups.filter((g) => g.year === year && g.subjectId === subjectId);
  return list.find((g) => house !== null && g.houses.includes(house)) ?? list[0] ?? null;
}

/** Conflitos de horário entre disciplinas escolhidas (mesmo dia e horário sobreposto). */
export function conflictsAmong(groups: readonly ClassGroup[]): Array<[SubjectId, SubjectId]> {
  const out: Array<[SubjectId, SubjectId]> = [];
  for (let i = 0; i < groups.length; i++)
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i]!;
      const b = groups[j]!;
      if (a.slots.some((x) => b.slots.some((y) => x.day === y.day && x.start < y.start + b.minutes && y.start < x.start + a.minutes))) out.push([a.subjectId, b.subjectId]);
    }
  return out;
}

/* ---------------- Calendário de aulas ---------------- */

const CAL_CACHE = new Map<number, AcademicCalendar>();
function cal(startYear: number): AcademicCalendar {
  let c = CAL_CACHE.get(startYear);
  if (!c) {
    c = hogwartsCalendar(startYear);
    if (CAL_CACHE.size > 20) CAL_CACHE.clear();
    CAL_CACHE.set(startYear, c);
  }
  return c;
}

/** Dia (número) tem aula? Só nos períodos letivos, antes dos exames (feriados excluídos). */
export function isTeachingDay(startYear: number, dn: number): boolean {
  const c = cal(startYear);
  const holiday = c.periods.some((p) => p.kind === 'holiday' && dn >= dayNumber(p.start) && dn <= dayNumber(p.end));
  if (holiday) return false;
  const first = dayNumber({ year: startYear, month: 9, day: 2 });
  const examStart = dayNumber({ year: startYear + 1, month: 6, day: 1 });
  return dn >= first && dn < examStart;
}

export const examStartDay = (startYear: number): number => dayNumber({ year: startYear + 1, month: 6, day: 1 });
export const yearStartDay = (startYear: number): number => dayNumber({ year: startYear, month: 9, day: 1 });
export const yearEndDay = (startYear: number): number => dayNumber({ year: startYear + 1, month: 6, day: 30 });
/** Última aula de voo (só no primeiro período). */
export const flyingEndDay = (startYear: number): number => dayNumber({ year: startYear, month: SchoolRules.timetable.flyingUntil.month, day: SchoolRules.timetable.flyingUntil.day });

/** A turma tem aula neste dia? */
export function groupMeets(g: ClassGroup, startYear: number, dn: number): boolean {
  if (!g.slots.some((x) => x.day === weekdayOfDayNumber(dn)) || !isTeachingDay(startYear, dn)) return false;
  if (g.subjectId === 'flying' && dn > flyingEndDay(startYear)) return false;
  return true;
}

/** Aulas planejadas da turma entre dois dias (inclusivo), em cache por turma/ano. */
const COUNT_CACHE = new Map<string, number[]>();
function prefixCounts(g: ClassGroup, startYear: number): number[] {
  const k = `${startYear}|${g.id}|${g.slots.map((x) => x.day).join(',')}`;
  let arr = COUNT_CACHE.get(k);
  if (!arr) {
    const from = yearStartDay(startYear);
    const to = examStartDay(startYear);
    arr = [];
    let n = 0;
    const wd = new Map<number, number>();
    for (const x of g.slots) wd.set(x.day, (wd.get(x.day) ?? 0) + 1);
    for (let dn = from; dn <= to; dn++) {
      if (groupMeets(g, startYear, dn)) n += wd.get(weekdayOfDayNumber(dn)) ?? 0;
      arr.push(n);
    }
    if (COUNT_CACHE.size > 600) COUNT_CACHE.clear();
    COUNT_CACHE.set(k, arr);
  }
  return arr;
}

/** Número de aulas realizadas pela turma até o dia `dn` (inclusive). */
export function sessionsUntil(g: ClassGroup, startYear: number, dn: number): number {
  const arr = prefixCounts(g, startYear);
  const i = dn - yearStartDay(startYear);
  if (i < 0) return 0;
  return arr[Math.min(i, arr.length - 1)] ?? 0;
}

/** Total de aulas planejadas da turma no ano letivo. */
export const plannedSessions = (g: ClassGroup, startYear: number): number => sessionsUntil(g, startYear, examStartDay(startYear));

export const dateOfDay = (dn: number): WorldDate => dateFromDayNumber(dn);

/** Ano escolar de quem entrou em `entryStartYear`, no ano letivo `startYear` (null fora de 1–7). */
export function schoolYearOf(entryStartYear: number | null, startYear: number): number | null {
  if (entryStartYear === null) return null;
  const y = startYear - entryStartYear + 1;
  return y >= 1 && y <= 7 ? y : null;
}

/** Disciplina de uma aula de um NPC estudante num período do dia (manhã = 0, tarde = 1). */
export function npcClassSubject(startYear: number, year: number, house: HouseId | null, dn: number, half: 0 | 1): SubjectId | null {
  const tt = timetableFor(startYear);
  const wd = weekdayOfDayNumber(dn);
  const mine = tt.groups.filter((g) => g.year === year && g.subjectId !== 'astronomy' && !ELECTIVE_SUBJECTS.includes(g.subjectId) && g.slots.some((x) => x.day === wd) && (house === null || g.houses.includes(house)));
  const part = mine.filter((g) => g.slots.some((x) => x.day === wd && (half === 0 ? x.start < 12 * 60 : x.start >= 12 * 60)));
  const pick = part[0] ?? mine[0];
  return pick && groupMeets(pick, startYear, dn) ? pick.subjectId : null;
}

/**
 * Todas as aulas de um NPC estudante naquele meio-dia (manhã = 0, tarde/noite = 1), na mesma grade do
 * protagonista. Astronomia entra na metade da tarde/noite do dia em que acontece. Optativas ficam de
 * fora (o motor social não sabe quais o NPC escolheu).
 */
export function npcClassSubjects(startYear: number, year: number, house: HouseId | null, dn: number, half: 0 | 1): SubjectId[] {
  const tt = timetableFor(startYear);
  const wd = weekdayOfDayNumber(dn);
  const out: SubjectId[] = [];
  for (const g of tt.groups) {
    if (g.year !== year || ELECTIVE_SUBJECTS.includes(g.subjectId) || (house !== null && !g.houses.includes(house))) continue;
    if (!g.slots.some((x) => x.day === wd && (half === 0 ? x.start < 12 * 60 : x.start >= 12 * 60))) continue;
    if (!groupMeets(g, startYear, dn) || out.includes(g.subjectId)) continue;
    out.push(g.subjectId);
  }
  return out;
}
