/**
 * Estado institucional de Hogwarts numa data (etapa 10, §9–§16, §234). Puro.
 *
 * QUEM ocupa cada cargo vem dos cargos datados da biblioteca canônica (`hogwartsStaffAt`) e é
 * corrigido pela linha temporal DA CAMPANHA (etapa 8):
 *  - quem morreu na campanha deixa o cargo (entra um substituto genérico, nunca alguém inventado
 *    com nome do cânone);
 *  - se a morte de Dumbledore não aconteceu na campanha, ele continua diretor depois de junho de
 *    1997 e Snape continua em Defesa (a sucessão canônica não é forçada);
 *  - fatos da linha temporal ligam medidas (dementadores, escolta, decretos) e o fechamento.
 * Com fidelidade "sandbox", nada do cânone é usado: só professores genéricos.
 */
import { LORE_ENTITIES } from '@/data/lore';
import { HOUSES } from '@/data/school/houses';
import { SCHOOL_RULES, type SchoolRule } from '@/data/school/regulations';
import { SUBJECTS, type SubjectId } from '@/data/school/subjects';
import { GENERIC_PROFILE, PROFILE_BY_TEACHER, type TeachingProfile } from '@/data/school/teaching';
import { hogwartsStaffAt, momentOf, staffFor, type StaffMember } from '@/engine/lore/canon';
import type { HistoryState } from '@/services/validation/historySchemas';
import type { HouseId } from './timetable';

export interface Teacher {
  /** Id da biblioteca (`char.*`) ou `generic:<disciplina>`. */
  id: string;
  name: string;
  profile: TeachingProfile;
  /** canon = cargo datado das obras; campaign = mudança da linha temporal; generic = sem registro. */
  source: 'canon' | 'campaign' | 'generic';
}

export interface InstitutionState {
  at: number;
  headmaster: { id: string; name: string } | null;
  heads: Record<HouseId, { id: string; name: string } | null>;
  teachers: Record<SubjectId, Teacher>;
  /** Regras em vigor (as condicionais dependem da linha temporal). */
  rules: SchoolRule[];
  measures: string[];
  closed: boolean;
  /** Chave estável (muda quando a equipe ou as medidas mudam). */
  key: string;
}

const DUMBLEDORE = 'char.albus-dumbledore';
const SNAPE = 'char.severus-snape';
/** Fim do ano letivo 1996–97 (morte canônica de Dumbledore em junho de 1997). */
const CANON_SUCCESSION_AT = { year: 1997, month: 6, day: 30 };

function profileOf(id: string, subject: SubjectId | null): TeachingProfile {
  const p = PROFILE_BY_TEACHER.get(id);
  if (p) return p;
  return { ...GENERIC_PROFILE, teacherId: subject ? `generic:${subject}` : id };
}

const generic = (s: SubjectId): Teacher => {
  const def = SUBJECTS.find((x) => x.id === s)!;
  return { id: `generic:${s}`, name: def.fallbackTeacher, profile: profileOf(`generic:${s}`, s), source: 'generic' };
};

const deadInCampaign = (h: HistoryState | null, id: string) => h?.people[id]?.alive === false;
const fact = (h: HistoryState | null, key: string) => (h ? h.facts[key] : undefined);

const after = (m: { year: number; month: number; day: number }, ref: { year: number; month: number; day: number }) =>
  m.year * 10000 + m.month * 100 + m.day > ref.year * 10000 + ref.month * 100 + ref.day;

/**
 * Equipe e situação da escola no minuto `at`. `canon = false` (sandbox): só perfis genéricos.
 */
export function institutionAt(at: number, history: HistoryState | null, canon = true): InstitutionState {
  const m = momentOf(at);
  let staff: StaffMember[] = canon ? hogwartsStaffAt(LORE_ENTITIES, m) : [];
  const notes: string[] = [];
  // Dumbledore vivo na campanha depois da data canônica da morte: a sucessão não acontece.
  const dumbledoreDeath = history?.events['hist.dumbledore-death'];
  const dumbledoreAlive = canon && history !== null && !deadInCampaign(history, DUMBLEDORE) && dumbledoreDeath?.status !== 'completed' && after(m, CANON_SUCCESSION_AT);
  if (dumbledoreAlive) {
    const earlier = hogwartsStaffAt(LORE_ENTITIES, { year: 1997, month: 5, day: 1 });
    const keep = earlier.filter((s) => s.id === DUMBLEDORE || s.id === SNAPE);
    staff = [...staff.filter((s) => !/Diretor(a)? de Hogwarts|^Diretor/i.test(s.post) && s.id !== SNAPE && s.id !== DUMBLEDORE), ...keep];
    notes.push('Dumbledore continua na direção (a linha temporal desta campanha divergiu).');
  }
  const removed = staff.filter((s) => deadInCampaign(history, s.id));
  if (removed.length) staff = staff.filter((s) => !deadInCampaign(history, s.id));

  const teachers = {} as Record<SubjectId, Teacher>;
  for (const s of SUBJECTS) {
    const hit = staffFor(staff, s.teacherPost);
    if (hit) teachers[s.id] = { id: hit.id, name: hit.name, profile: profileOf(hit.id, s.id), source: dumbledoreAlive && hit.id === SNAPE ? 'campaign' : 'canon' };
    else teachers[s.id] = generic(s.id);
  }
  for (const r of removed) {
    const subj = SUBJECTS.find((s) => s.teacherPost.test(r.post));
    if (subj && teachers[subj.id].source === 'generic') teachers[subj.id] = { ...teachers[subj.id], source: 'campaign' };
  }
  const headHit = staff.find((s) => /^Diretora? de Hogwarts|^Diretora?\b(?! da)/i.test(s.post));
  const headmaster = headHit ? { id: headHit.id, name: headHit.name } : null;
  const heads = {} as InstitutionState['heads'];
  for (const h of HOUSES) {
    const hit = staffFor(staff, h.headPost);
    heads[h.id] = hit ? { id: hit.id, name: hit.name } : null;
  }

  const rules = SCHOOL_RULES.filter((r) => {
    if (!r.when) return true;
    if (r.when.fact) return fact(history, r.when.fact[0]) === r.when.fact[1];
    if (r.when.artifactAt) return history?.artifacts[r.when.artifactAt[0]]?.location === r.when.artifactAt[1];
    return true;
  });
  const measures: string[] = [...notes];
  if (fact(history, 'dementors.hogwarts') === true) measures.push('Dementadores guardam os portões: saídas controladas.');
  if (fact(history, 'chamber.open') === true) measures.push('Escolta entre as aulas e toque de recolher antecipado.');
  if (fact(history, 'umbridge.hogwarts') === true) measures.push('Decretos educacionais em vigor: grupos estudantis precisam de autorização.');
  if (fact(history, 'triwizard.active') === true) measures.push('Torneio Tribruxo em andamento: delegações visitantes no castelo.');
  if (removed.length) measures.push(`Substituição de professores: ${removed.map((r) => r.name).join(', ')}.`);
  // Fechamento só por fato da linha temporal (nenhum acontecimento canônico fecha a escola).
  const closed = history !== null && fact(history, 'hogwarts.open') === false && m.year > 1100;
  const key = [headmaster?.id ?? '-', ...Object.values(teachers).map((t) => t.id), ...measures].join('|').slice(0, 2000);
  return { at, headmaster, heads, teachers, rules, measures: measures.slice(0, 20), closed, key };
}
