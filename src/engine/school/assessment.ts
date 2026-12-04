/**
 * Avaliações (etapa 10, §100–§122). Puro e determinístico.
 *
 * Pontuação 0–1,5 (guardada em milésimos) com componentes VERIFICÁVEIS:
 *   conhecimento (teoria OU prática, conforme o componente da prova) × 0,70
 * + experiência (horas reais na disciplina / horas esperadas) × 0,08
 * + atributos da disciplina, com teto (nunca aprovam sozinhos)
 * + preparação (estudo real nas quatro semanas anteriores) × 0,10
 * − fadiga no dia + variação do dia (sorteio pela semente).
 * Teoria e prática são medidas separadamente: quem só leu vai bem na teórica e mal na prática.
 */
import { SchoolRules, GRADE_ORDER } from '@/data/rules/schoolRules';
import type { SubjectId } from '@/data/school/subjects';
import { subjectDef } from '@/data/school/subjects';
import { hashRoll } from '@/engine/history/core';
import type { Grade } from '@/services/validation/schoolSchemas';

export interface ExamInput {
  id: string;
  seed: string;
  subjectId: SubjectId;
  component: 'theory' | 'practical';
  /** Domínio (0–1,5) do componente medido. */
  mastery: number;
  /** Horas de experiência registradas pelo motor e horas esperadas até aqui. */
  experienceHours: number;
  expectedHours: number;
  /** Horas de estudo e prática dirigidos à disciplina nas quatro semanas anteriores. */
  prepHours: number;
  /** Atributos efetivos (pontos). */
  attrs: Partial<Record<string, number>>;
  /** Fadiga (0–100) no dia da prova. */
  fatigue: number;
  /** Rigor do examinador (0–100). */
  strictness: number;
}

export interface ExamScore {
  score: number;
  grade: Grade;
  factors: { knowledge: number; experience: number; attributes: number; preparation: number; fatigue: number; luck: number };
}

const THEORY_ATTRS = ['intelligence', 'wisdom', 'willpower'];
/** Horas de preparação que contam como preparo completo (quatro semanas). */
const PREP_FULL_HOURS = 12;

export function gradeOf(score1000: number): Grade {
  const s = score1000 / 1000;
  for (const g of [...GRADE_ORDER].reverse()) if (s >= SchoolRules.grades[g]) return g;
  return 'T';
}

export function scoreExam(i: ExamInput): ExamScore {
  const A = SchoolRules.assessment;
  const knowledge = A.knowledge * Math.max(0, Math.min(1.5, i.mastery));
  const experience = A.experience * Math.min(1.5, i.expectedHours > 0 ? i.experienceHours / i.expectedHours : 0);
  const attrIds = i.component === 'theory' ? THEORY_ATTRS : subjectDef(i.subjectId).practiceAttrs;
  const avg = attrIds.reduce((s, a) => s + Math.max(0, i.attrs[a] ?? 0), 0) / Math.max(1, attrIds.length);
  const attributes = Math.min(A.attributeCap, A.attributes * Math.min(1.25, avg / 15));
  const preparation = A.preparation * Math.min(1.5, i.prepHours / PREP_FULL_HOURS);
  const fatigue = -A.fatigue * Math.max(0, Math.min(100, i.fatigue - 40)) / 60;
  // Examinador rigoroso estreita a variação para cima; ninguém é aprovado só pela sorte.
  const roll = hashRoll(i.seed, 'exam', i.id) * 2 - 1;
  const luck = roll * A.luck * (roll > 0 ? 1 - i.strictness / 250 : 1);
  const raw = knowledge + experience + attributes + preparation + fatigue + luck;
  const score = Math.max(0, Math.min(1500, Math.round(raw * 1000)));
  const m = (x: number) => Math.round(x * 1000);
  return { score, grade: gradeOf(score), factors: { knowledge: m(knowledge), experience: m(experience), attributes: m(attributes), preparation: m(preparation), fatigue: m(fatigue), luck: m(luck) } };
}

export const passes = (g: Grade | null): boolean => g !== null && (SchoolRules.passing as readonly string[]).includes(g);
export const gradeRank = (g: Grade): number => GRADE_ORDER.indexOf(g);
export const atLeast = (g: Grade | null | undefined, min: Grade): boolean => !!g && gradeRank(g) >= gradeRank(min);

/** Melhor nota entre componentes (o boletim mostra cada um; a nota final é a média arredondada para baixo). */
export function combine(grades: readonly Grade[]): Grade | null {
  if (!grades.length) return null;
  const avg = grades.reduce((s, g) => s + gradeRank(g), 0) / grades.length;
  return GRADE_ORDER[Math.floor(avg + 1e-9)] ?? 'T';
}
