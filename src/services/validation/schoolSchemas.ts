/**
 * Camada ESCOLAR da campanha (etapa 10): `campaign.state.school`, OPCIONAL e versionada à parte
 * (`SCHOOL_SCHEMA_VERSION`). Campanhas anteriores continuam válidas sem migração: ausente = o estado
 * é criado na primeira sincronização a partir da data ATUAL — anos anteriores ao início da campanha
 * ficam "sem registro", nunca com notas inventadas.
 *
 * A definição de Hogwarts (currículo, casas, regras) é estática em `data/school/*`; aqui só fica o
 * que é da campanha: matrícula, frequência, aprendizado por unidade, notas, pontos, disciplina,
 * biblioteca, clubes, cartas e o estado institucional derivado da linha temporal.
 */
import { z } from 'zod';
import { SUBJECT_IDS } from '@/data/school/subjects';
import { HOUSE_IDS } from '@/types/creationEnums';
import { worldMinuteSchema } from './timeSchemas';

export const SCHOOL_SCHEMA_VERSION = 1;

const t = (max: number) => z.string().max(max);
const tl = (max: number) => z.string().min(1).max(max);
const int = z.number().int();
const nat = z.number().int().min(0);
const minute = worldMinuteSchema;
const subject = z.enum(SUBJECT_IDS);
const house = z.enum(HOUSE_IDS);

export const GRADE_IDS = ['O', 'E', 'A', 'P', 'D', 'T'] as const;
export const grade = z.enum(GRADE_IDS);
export type Grade = (typeof GRADE_IDS)[number];

export const STUDENT_STATUS_IDS = [
  'not-eligible', 'awaiting-letter', 'letter-received', 'declined', 'enrolled', 'graduated', 'graduated-before', 'withdrawn', 'other-school', 'home-schooled', 'not-enrolled', 'adult',
] as const;
export type StudentStatus = (typeof STUDENT_STATUS_IDS)[number];

export const schoolConfigSchema = z.object({
  schoolSimulationEnabled: z.boolean(),
  academicProgressionEnabled: z.boolean(),
  independentNpcEducation: z.boolean(),
  schoolCalendarEnabled: z.boolean(),
  schoolAttendanceEnabled: z.boolean(),
  automaticRoutineClasses: z.boolean(),
  academicKnowledgeGraph: z.boolean(),
  personalizedStudyMethods: z.boolean(),
  independentStudyEnabled: z.boolean(),
  electiveSubjectsEnabled: z.boolean(),
  advancedStudyAllowed: z.boolean(),
  housePointsEnabled: z.boolean(),
  houseCupEnabled: z.boolean(),
  schoolClubsEnabled: z.boolean(),
  academicReports: z.enum(['milestone_based', 'weekly', 'off']),
  schoolSimulationResolution: z.enum(['adaptive', 'detailed', 'aggregate']),
});
export type SchoolConfigState = z.infer<typeof schoolConfigSchema>;

export const enrollmentSchema = z.object({
  subjectId: subject,
  level: z.enum(['regular', 'newt']),
  since: minute,
  status: z.enum(['active', 'dropped', 'completed']),
  reason: t(200),
});
export type Enrollment = z.infer<typeof enrollmentSchema>;

export const homeworkSchema = z.object({
  id: tl(60),
  subjectId: subject,
  unitId: tl(80),
  setAt: minute,
  dueAt: minute,
  minutes: z.number().int().min(10).max(600),
  /** Horas de estudo da disciplina registradas pelo motor desde a entrega do dever. */
  progressMinutes: nat,
  status: z.enum(['open', 'done', 'late', 'missing']),
  grade: grade.nullable(),
  doneAt: minute.nullable(),
});
export type Homework = z.infer<typeof homeworkSchema>;

export const ASSESSMENT_KIND_IDS = ['final', 'owl', 'newt', 'class'] as const;
export const COMPONENT_IDS = ['theory', 'practical', 'oral', 'essay'] as const;

export const assessmentSchema = z.object({
  id: tl(80),
  kind: z.enum(ASSESSMENT_KIND_IDS),
  subjectId: subject,
  component: z.enum(COMPONENT_IDS),
  at: minute,
  /** Pontuação 0–1500 (milésimos da escala 0–1,5). */
  score: z.number().int().min(0).max(1500),
  grade: grade.nullable(),
  /** null = realizada; 'absent' = não compareceu (sem nota). */
  absence: z.enum(['absent']).nullable(),
  examiner: t(120),
  /** Fatores (milésimos) que formaram a nota — explicação verificável (§106). */
  factors: z.object({ knowledge: int, experience: int, attributes: int, preparation: int, fatigue: int, luck: int }),
});
export type AssessmentResult = z.infer<typeof assessmentSchema>;

export const yearRecordSchema = z.object({
  year: z.number().int().min(1).max(7),
  startYear: z.number().int().min(1000).max(9999),
  status: z.enum(['active', 'completed', 'interrupted']),
  /** Ano vivido antes do início da campanha (sem registro: nada é inventado). */
  preCampaign: z.boolean(),
  enrollments: z.array(enrollmentSchema).max(16),
  sessionsHeld: z.partialRecord(subject, nat),
  attendance: z.partialRecord(subject, z.object({ attended: nat, missed: nat, recovered: nat })),
  /** Unidades com conteúdo perdido por falta e ainda não recuperado. */
  missedUnits: z.array(tl(80)).max(300),
  homework: z.array(homeworkSchema).max(500),
  /** Resumo dos deveres já encerrados (os detalhes antigos são compactados). */
  homeworkSummary: z.partialRecord(subject, z.object({ done: nat, late: nat, missing: nat })),
  /** Provas marcadas na agenda (compromissos reais do motor temporal). */
  exams: z.array(z.object({
    id: tl(80), kind: z.enum(ASSESSMENT_KIND_IDS), subjectId: subject, component: z.enum(COMPONENT_IDS), at: minute, minutes: z.number().int().min(30).max(300),
    appointmentId: t(96).nullable(), status: z.enum(['scheduled', 'done', 'absent', 'cancelled']),
  })).max(40),
  assessments: z.array(assessmentSchema).max(200),
  examsScheduled: z.boolean(),
  /** Situação ao fim do ano (aprovado, com pendências…). */
  outcome: z.enum(['promoted', 'promoted-with-gaps', 'graduated', 'none']).nullable(),
  /** Notas finais por disciplina (resumo do boletim). */
  finals: z.partialRecord(subject, grade),
});
export type YearRecord = z.infer<typeof yearRecordSchema>;

export const unitLearningSchema = z.object({
  /** Teoria e prática em unidades do motor (×10 000), distribuídas a partir do conhecimento real. */
  t: nat,
  p: nat,
  /** Horas de experiência atribuídas à unidade. */
  h: z.number().min(0).max(1e6),
  sessions: nat,
  missed: nat,
  studied: z.number().min(0).max(1e6),
  first: minute,
  last: minute,
});
export type UnitLearning = z.infer<typeof unitLearningSchema>;

export const studyStepSchema = z.object({ kind: z.enum(['read', 'notes', 'practice', 'review', 'recall', 'teach', 'rest']), minutes: z.number().int().min(5).max(240) });
export const studyMethodSchema = z.object({
  id: tl(60),
  name: tl(80),
  steps: z.array(studyStepSchema).min(1).max(12),
  createdAt: minute,
  /** Uso real: horas e ganhos observados (milésimos de ponto/hora) — eficiência medida, nunca declarada. */
  hours: z.number().min(0).max(1e6),
  gainT: nat,
  gainP: nat,
});
export type StudyMethod = z.infer<typeof studyMethodSchema>;

export const studyPlanSchema = z.object({
  id: tl(60),
  routineIds: z.array(tl(96)).max(4),
  subjectId: subject,
  target: z.enum(['current', 'catch-up', 'review', 'advanced', 'unit']),
  unitId: t(80).nullable(),
  methodId: t(60).nullable(),
  bookId: t(80).nullable(),
  createdAt: minute,
  status: z.enum(['active', 'paused', 'ended']),
  label: tl(100),
});
export type StudyPlan = z.infer<typeof studyPlanSchema>;

export const violationSchema = z.object({
  id: tl(60),
  at: minute,
  ruleId: tl(60),
  place: tl(60),
  /** Quem viu (ids de NPCs). */
  witnesses: z.array(tl(96)).max(12),
  evidence: z.number().int().min(0).max(100),
  discovered: z.boolean(),
  discoveredAt: minute.nullable(),
  discoveredBy: t(120),
  actions: z.array(tl(40)).max(8),
  pointsLost: nat,
  note: t(300),
});
export type Violation = z.infer<typeof violationSchema>;

export const pointTxSchema = z.object({
  id: tl(60),
  at: minute,
  house,
  delta: z.number().int().min(-500).max(500),
  authority: tl(120),
  reason: tl(200),
  /** Estudante envolvido (protagonista = 'self'; NPC = id; agregado = null). */
  studentId: t(96).nullable(),
  kind: z.enum(['class', 'conduct', 'achievement', 'violation', 'aggregate', 'homework']),
  startYear: int,
});
export type PointTx = z.infer<typeof pointTxSchema>;

export const letterSchema = z.object({
  id: tl(60),
  at: minute,
  from: tl(120),
  kind: z.enum(['admission', 'family', 'school', 'results', 'discipline', 'library']),
  title: tl(120),
  text: t(1600),
  read: z.boolean(),
});
export type SchoolLetter = z.infer<typeof letterSchema>;

export const schoolEventSchema = z.object({
  id: tl(60),
  at: minute,
  kind: z.enum(['term', 'feast', 'exam', 'results', 'cup', 'points', 'discipline', 'staff', 'institution', 'library', 'club', 'enrollment', 'letter', 'graduation', 'role', 'study', 'attendance', 'holiday']),
  text: tl(400),
  importance: z.number().int().min(0).max(100),
  /** O protagonista sabe (aparece na interface). */
  known: z.boolean(),
});
export type SchoolEvent = z.infer<typeof schoolEventSchema>;

export const clubMembershipSchema = z.object({
  clubId: tl(60),
  since: minute,
  until: minute.nullable(),
  routineId: t(96).nullable(),
  role: z.enum(['member', 'founder', 'leader']),
});

export const createdClubSchema = z.object({
  id: tl(60),
  name: tl(80),
  goal: tl(200),
  sponsorId: tl(96),
  sponsorName: tl(120),
  weekday: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(1439),
  minutes: z.number().int().min(30).max(240),
  activityId: tl(64),
  createdAt: minute,
  members: z.array(tl(96)).max(40),
  status: z.enum(['active', 'closed']),
});
export type CreatedClub = z.infer<typeof createdClubSchema>;

export const schoolStateSchema = z.object({
  schemaVersion: z.literal(SCHOOL_SCHEMA_VERSION),
  rulesVersion: t(20),
  curriculumVersion: t(20),
  config: schoolConfigSchema,
  initializedAt: minute,
  syncedUntil: minute,
  backlog: z.boolean(),
  student: z.object({
    status: z.enum(STUDENT_STATUS_IDS),
    schoolId: tl(40),
    letterAt: minute.nullable(),
    replyAt: minute.nullable(),
    /** Ano civil em que o 1º ano começa (calculado da data de nascimento). */
    entryStartYear: int.nullable(),
    /** Optativas escolhidas pelo jogador (valem do 3º ano em diante). */
    electives: z.array(subject).max(5),
    prep: z.record(tl(40), z.object({ acquired: z.boolean(), at: minute.nullable(), note: t(160) })),
    timeTurner: z.object({ status: z.enum(['none', 'requested', 'denied', 'granted']), at: minute.nullable(), by: t(120), reason: t(300) }),
    dormitory: z.object({ room: tl(80), mates: z.array(tl(96)).max(8) }).nullable(),
    standing: z.enum(['good', 'warned', 'probation', 'suspended', 'expelled']),
    graduatedAt: minute.nullable(),
  }),
  years: z.array(yearRecordSchema).max(12),
  learning: z.record(tl(80), unitLearningSchema),
  /** Rotinas de aula por disciplina (uma por horário distinto da turma). */
  classRoutines: z.partialRecord(subject, z.array(tl(96)).max(3)),
  routineBaseline: z.record(tl(96), z.object({ done: nat, missed: nat, minutes: nat })),
  knowledgeBaseline: z.partialRecord(subject, z.object({ t: nat, p: nat, h: z.number().min(0) })),
  studyPlans: z.array(studyPlanSchema).max(40),
  methods: z.array(studyMethodSchema).max(20),
  library: z.object({
    loans: z.array(z.object({ bookId: tl(80), at: minute, due: minute, returned: minute.nullable() })).max(200),
    permissions: z.array(z.object({ bookId: tl(80), by: tl(120), at: minute })).max(60),
    reading: z.record(tl(80), z.number().min(0).max(1e5)),
    searches: z.array(z.object({ at: minute, query: t(120), results: z.array(tl(80)).max(20) })).max(10),
  }),
  qualifications: z.array(z.object({ id: tl(60), kind: z.enum(['owl', 'newt']), subjectId: subject, grade, at: minute, startYear: int })).max(40),
  points: z.object({
    ledger: z.array(pointTxSchema).max(1500),
    totals: z.record(t(8), z.partialRecord(house, int)),
    cups: z.array(z.object({ startYear: int, winner: house.nullable(), totals: z.partialRecord(house, int), at: minute })).max(20),
  }),
  discipline: z.object({
    violations: z.array(violationSchema).max(300),
    detentions: z.array(z.object({ id: tl(60), at: minute, appointmentId: t(96).nullable(), task: tl(160), by: tl(120), violationId: tl(60) })).max(200),
    warnings: nat,
    lettersHome: nat,
  }),
  roles: z.array(z.object({ role: z.enum(['prefect', 'head-student']), startYear: int, house: house.nullable(), holderId: tl(96), holderName: tl(120) })).max(200),
  clubs: z.object({ memberships: z.array(clubMembershipSchema).max(40), created: z.array(createdClubSchema).max(20) }),
  places: z.object({ discovered: z.array(tl(60)).max(60) }),
  letters: z.array(letterSchema).max(200),
  events: z.array(schoolEventSchema).max(400),
  npcResults: z.array(z.object({ npcId: tl(96), startYear: int, year: z.number().int().min(1).max(7), grades: z.partialRecord(subject, grade) })).max(3000),
  career: z.object({ interests: z.array(tl(40)).max(8), meetingAt: minute.nullable(), goal: t(40).nullable() }),
  reports: z.array(z.object({ id: tl(60), at: minute, kind: z.enum(['week', 'term', 'year', 'owl', 'newt', 'graduation', 'admission']), title: tl(160), lines: z.array(t(300)).max(40) })).max(40),
  institution: z.object({
    staffKey: t(2000),
    headmasterId: t(96).nullable(),
    closed: z.boolean(),
    measures: z.array(tl(160)).max(20),
  }),
  processed: z.array(tl(120)).max(400),
  /** Marcadores incrementais (última semana processada etc.). */
  marks: z.record(t(40), int),
  seq: nat,
});
export type SchoolState = z.infer<typeof schoolStateSchema>;

/* ---------------- Comandos ---------------- */

const opId = tl(120);
const common = { operationId: opId };

export const schoolCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('query'), topic: z.enum(['status', 'timetable', 'grades', 'learning', 'points', 'library', 'clubs', 'teachers']) }),
  z.object({ type: z.literal('reply-letter'), ...common, accept: z.boolean() }),
  z.object({ type: z.literal('acquire-item'), ...common, itemId: tl(40), note: t(160).default('') }),
  z.object({ type: z.literal('choose-electives'), ...common, subjects: z.array(subject).max(5) }),
  z.object({ type: z.literal('enroll-subject'), ...common, subjectId: subject }),
  z.object({ type: z.literal('drop-subject'), ...common, subjectId: subject, reason: t(200).default('') }),
  z.object({ type: z.literal('request-time-turner'), ...common, reason: t(300).default('') }),
  z.object({ type: z.literal('define-method'), ...common, name: tl(80), steps: z.array(studyStepSchema).min(1).max(12) }),
  z.object({
    type: z.literal('create-study-plan'), ...common, subjectId: subject, target: z.enum(['current', 'catch-up', 'review', 'advanced', 'unit']), unitId: t(80).nullable().default(null),
    mode: z.enum(['theory', 'practice', 'mixed']).default('mixed'), methodId: t(60).nullable().default(null), bookId: t(80).nullable().default(null),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7), startMinute: z.number().int().min(0).max(1439), minutes: z.number().int().min(15).max(360),
  }),
  z.object({ type: z.literal('set-study-plan'), ...common, planId: tl(60), status: z.enum(['active', 'paused', 'ended']) }),
  z.object({ type: z.literal('library-search'), ...common, query: tl(120) }),
  z.object({ type: z.literal('borrow-book'), ...common, bookId: tl(80) }),
  z.object({ type: z.literal('return-book'), ...common, bookId: tl(80) }),
  z.object({ type: z.literal('request-permission'), ...common, bookId: tl(80), teacherId: tl(96) }),
  z.object({ type: z.literal('ask-teacher-help'), ...common, subjectId: subject, start: minute.optional() }),
  z.object({ type: z.literal('commit-violation'), ...common, ruleId: tl(60), stealth: z.enum(['none', 'careful', 'very-careful']).default('none'), note: t(300).default('') }),
  z.object({ type: z.literal('explore'), ...common, placeId: tl(60) }),
  z.object({ type: z.literal('join-club'), ...common, clubId: tl(60) }),
  z.object({ type: z.literal('leave-club'), ...common, clubId: tl(60) }),
  z.object({
    type: z.literal('create-club'), ...common, name: tl(80), goal: tl(200), sponsorId: tl(96), weekday: z.number().int().min(0).max(6), startMinute: z.number().int().min(0).max(1439),
    minutes: z.number().int().min(30).max(240), activityId: tl(64),
  }),
  z.object({ type: z.literal('career-interest'), ...common, careers: z.array(tl(40)).max(8) }),
  z.object({ type: z.literal('mark-letter-read'), ...common, letterId: tl(60) }),
  z.object({ type: z.literal('set-config'), ...common, patch: schoolConfigSchema.partial() }),
  z.object({ type: z.literal('request-transfer'), ...common, schoolId: tl(40) }),
]);
export type SchoolCommand = z.infer<typeof schoolCommandSchema>;
export type SchoolCommandSource = 'player' | 'engine' | 'ai' | 'test';
/** A IA só consulta: matrícula, notas, pontos e disciplina nunca mudam por texto gerado. */
export const AI_ALLOWED_SCHOOL_COMMANDS = ['query'] as const;
