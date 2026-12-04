/**
 * Catálogo de atividades com DURAÇÃO (etapa 4). Cada atividade declara o que o motor executa
 * (treino da etapa 3, descanso, sono, refeição, consolidação ou só passagem de tempo), duração
 * prevista/mínima/máxima, exigências de atenção/físicas/mágicas, compatibilidade com
 * multitarefa, local e recursos. A IA futura não declara durações: usa estas definições.
 */
import type { Bucket } from '@/services/validation/timeSchemas';
import { SUBJECTS, classActivityId, lessonActivityId, practiceActivityId, studyActivityId, type SubjectDefinition } from '@/data/school/subjects';

export type EngineAction =
  | { kind: 'train'; activityId: string }
  | { kind: 'rest'; restKind: 'rest' | 'active-recovery' }
  | { kind: 'sleep' }
  | { kind: 'meal' }
  | { kind: 'consolidate'; consolidation: 'review' | 'spaced-repetition' | 'practical-application' | 'error-correction' }
  /** Só passagem de tempo (deslocamento, higiene, trabalho sem desenvolvimento modelado). */
  | { kind: 'time' }
  /** Efeito já aplicado por um comando direto do motor (treino/descanso): só ocupa o relógio. */
  | { kind: 'none' };

export interface TimeActivityDefinition {
  id: string;
  label: string;
  bucket: Bucket;
  engine: EngineAction;
  /** Exigência de atenção: 'full' nunca admite atividade secundária. */
  attention: 'none' | 'partial' | 'full';
  physical: 0 | 1 | 2;
  magical: 0 | 1 | 2;
  /** Pode hospedar uma atividade secundária compatível (ex.: refeição + conversa). */
  canHost: boolean;
  /** Pode ser secundária de outra (produtividade reduzida). */
  canBeSecondary: boolean;
  duration: { min: number; default: number; max: number };
  /** Exige continuidade: nunca é dividida sem autorização explícita. */
  continuous: boolean;
  /** Recursos que o local ou o personagem precisam oferecer. */
  requires: string[];
  interruptible: boolean;
  /** Atividade de desenvolvimento (conta como esforço para projetos compatíveis). */
  development: boolean;
  description: string;
}

const a = (d: Omit<TimeActivityDefinition, 'canHost' | 'canBeSecondary' | 'continuous' | 'requires' | 'interruptible' | 'development' | 'description'> & Partial<TimeActivityDefinition>): TimeActivityDefinition => ({
  canHost: false, canBeSecondary: false, continuous: false, requires: [], interruptible: true, development: false, description: '', ...d,
});

/** Etapa 10: aula, estudo e prática de cada disciplina (motor: atividades `lesson-/study-/practice-` da etapa 3). */
const NON_MAGICAL_SUBJECTS = new Set(['history', 'astronomy', 'arithmancy', 'runes', 'muggle-studies']);
function schoolTimeActivities(s: SubjectDefinition): TimeActivityDefinition[] {
  const magical = !NON_MAGICAL_SUBJECTS.has(s.id);
  return [
    a({ id: classActivityId(s.id), label: `Aula de ${s.name}`, bucket: 'class', engine: { kind: 'train', activityId: lessonActivityId(s.id) }, attention: 'full', physical: s.id === 'flying' ? 2 : 0, magical: magical ? 1 : 0, duration: { min: 45, default: 60, max: 180 }, continuous: true, requires: s.id === 'flying' ? ['flying-area'] : ['classroom'], development: true, description: `Aula de ${s.name} na escola (etapa 10).` }),
    a({ id: studyActivityId(s.id), label: `Estudo de ${s.name}`, bucket: 'study', engine: { kind: 'train', activityId: studyActivityId(s.id) }, attention: 'full', physical: 0, magical: 0, duration: { min: 15, default: 60, max: 360 }, requires: ['books'], development: true, description: `Estudo individual de ${s.name}.` }),
    a({ id: practiceActivityId(s.id), label: `Prática de ${s.name}`, bucket: 'training', engine: { kind: 'train', activityId: practiceActivityId(s.id) }, attention: 'full', physical: s.id === 'flying' ? 2 : 0, magical: magical ? 2 : 0, duration: { min: 15, default: 60, max: 240 }, requires: s.id === 'flying' ? ['flying-area'] : magical ? ['practice-space'] : ['books'], development: true, description: `Prática individual de ${s.name}.` }),
  ];
}

export const TIME_ACTIVITIES: readonly TimeActivityDefinition[] = [
  // Necessidades básicas
  a({ id: 'sleep', label: 'Sono', bucket: 'sleep', engine: { kind: 'sleep' }, attention: 'none', physical: 0, magical: 0, duration: { min: 60, default: 480, max: 840 }, continuous: true, requires: ['bed'], description: 'Recuperação física, mental e mágica; consolida o aprendizado existente (não cria conhecimento).' }),
  a({ id: 'nap', label: 'Cochilo', bucket: 'sleep', engine: { kind: 'sleep' }, attention: 'none', physical: 0, magical: 0, duration: { min: 15, default: 30, max: 90 }, continuous: true, description: 'Sono curto.' }),
  a({ id: 'meal', label: 'Refeição', bucket: 'meals', engine: { kind: 'meal' }, attention: 'partial', physical: 0, magical: 0, canHost: true, canBeSecondary: true, duration: { min: 15, default: 30, max: 120 }, description: 'Alimentação automática conforme local e recursos.' }),
  a({ id: 'hygiene', label: 'Higiene e preparação', bucket: 'hygiene', engine: { kind: 'time' }, attention: 'partial', physical: 0, magical: 0, duration: { min: 10, default: 45, max: 120 } }),
  a({ id: 'free-time', label: 'Tempo livre', bucket: 'free', engine: { kind: 'rest', restKind: 'rest' }, attention: 'none', physical: 0, magical: 0, canHost: true, duration: { min: 5, default: 60, max: 1440 }, description: 'Sem compromissos: descanso acordado.' }),
  // Descanso e lazer
  a({ id: 'rest', label: 'Descanso', bucket: 'rest', engine: { kind: 'rest', restKind: 'rest' }, attention: 'none', physical: 0, magical: 0, canHost: true, duration: { min: 15, default: 60, max: 480 } }),
  a({ id: 'leisure-walk', label: 'Caminhada', bucket: 'rest', engine: { kind: 'rest', restKind: 'active-recovery' }, attention: 'partial', physical: 1, magical: 0, canHost: true, duration: { min: 15, default: 45, max: 240 } }),
  a({ id: 'leisure-reading', label: 'Leitura recreativa', bucket: 'rest', engine: { kind: 'rest', restKind: 'rest' }, attention: 'partial', physical: 0, magical: 0, duration: { min: 15, default: 60, max: 240 } }),
  a({ id: 'family-time', label: 'Tempo com a família', bucket: 'social', engine: { kind: 'rest', restKind: 'rest' }, attention: 'partial', physical: 0, magical: 0, canHost: true, duration: { min: 30, default: 120, max: 480 } }),
  a({ id: 'contemplation', label: 'Contemplação', bucket: 'rest', engine: { kind: 'rest', restKind: 'rest' }, attention: 'partial', physical: 0, magical: 0, duration: { min: 15, default: 30, max: 120 } }),
  // Social (nem todo social é descanso)
  a({ id: 'conversation', label: 'Conversa', bucket: 'social', engine: { kind: 'train', activityId: 'social-practice' }, attention: 'partial', physical: 0, magical: 0, canBeSecondary: true, duration: { min: 15, default: 60, max: 240 }, development: true }),
  a({ id: 'stressful-meeting', label: 'Reunião tensa', bucket: 'social', engine: { kind: 'train', activityId: 'social-practice' }, attention: 'full', physical: 0, magical: 0, duration: { min: 30, default: 60, max: 240 }, development: true, description: 'Aumenta a fadiga mental (intensidade elevada).' }),
  // Estudo
  a({ id: 'theory-study', label: 'Estudo teórico', bucket: 'study', engine: { kind: 'train', activityId: 'theory-reading' }, attention: 'full', physical: 0, magical: 0, duration: { min: 30, default: 120, max: 360 }, requires: ['books'], development: true, description: 'Exige fonte de conhecimento (livros).' }),
  a({ id: 'guided-study', label: 'Estudo orientado', bucket: 'study', engine: { kind: 'train', activityId: 'guided-study' }, attention: 'full', physical: 0, magical: 0, duration: { min: 30, default: 90, max: 240 }, requires: ['teachers'], development: true }),
  a({ id: 'class', label: 'Aula', bucket: 'class', engine: { kind: 'train', activityId: 'guided-study' }, attention: 'full', physical: 0, magical: 1, duration: { min: 45, default: 90, max: 180 }, continuous: true, requires: ['classroom'], development: true, description: 'Aulas completas de Hogwarts: etapa 10. Aqui apenas o tempo e o estudo orientado.' }),
  a({ id: 'exam', label: 'Avaliação', bucket: 'class', engine: { kind: 'train', activityId: 'problem-solving' }, attention: 'full', physical: 0, magical: 1, duration: { min: 60, default: 120, max: 240 }, continuous: true, requires: ['classroom'], interruptible: false, development: true }),
  a({ id: 'review', label: 'Revisão', bucket: 'study', engine: { kind: 'consolidate', consolidation: 'review' }, attention: 'full', physical: 0, magical: 0, canBeSecondary: true, duration: { min: 15, default: 45, max: 120 }, development: true, description: 'Consolida o que foi praticado; não cria conhecimento novo.' }),
  a({ id: 'spaced-review', label: 'Revisão espaçada', bucket: 'study', engine: { kind: 'consolidate', consolidation: 'spaced-repetition' }, attention: 'full', physical: 0, magical: 0, duration: { min: 15, default: 30, max: 90 }, development: true }),
  a({ id: 'problem-solving', label: 'Resolução de problemas', bucket: 'study', engine: { kind: 'train', activityId: 'problem-solving' }, attention: 'full', physical: 0, magical: 0, duration: { min: 30, default: 60, max: 240 }, development: true }),
  // Treinamento
  a({ id: 'spell-practice', label: 'Prática de feitiços', bucket: 'training', engine: { kind: 'train', activityId: 'spell-practice' }, attention: 'full', physical: 1, magical: 2, duration: { min: 20, default: 60, max: 240 }, requires: ['practice-space'], development: true }),
  a({ id: 'precision-drills', label: 'Exercícios de precisão mágica', bucket: 'training', engine: { kind: 'train', activityId: 'precision-drills' }, attention: 'full', physical: 0, magical: 2, duration: { min: 20, default: 60, max: 180 }, requires: ['practice-space'], development: true }),
  a({ id: 'channeling', label: 'Canalização mágica', bucket: 'training', engine: { kind: 'train', activityId: 'channeling' }, attention: 'full', physical: 0, magical: 2, duration: { min: 20, default: 45, max: 180 }, development: true }),
  a({ id: 'meditation', label: 'Meditação', bucket: 'training', engine: { kind: 'train', activityId: 'meditation' }, attention: 'partial', physical: 0, magical: 0, duration: { min: 10, default: 30, max: 120 }, development: true }),
  a({ id: 'concentration', label: 'Prática de concentração', bucket: 'training', engine: { kind: 'train', activityId: 'concentration' }, attention: 'full', physical: 0, magical: 0, duration: { min: 15, default: 45, max: 120 }, development: true }),
  a({ id: 'physical-training', label: 'Exercícios físicos', bucket: 'training', engine: { kind: 'train', activityId: 'physical-training' }, attention: 'partial', physical: 2, magical: 0, duration: { min: 20, default: 60, max: 180 }, requires: ['open-space'], development: true }),
  a({ id: 'flight-practice', label: 'Prática de voo', bucket: 'training', engine: { kind: 'train', activityId: 'flight-practice' }, attention: 'full', physical: 2, magical: 1, duration: { min: 30, default: 60, max: 180 }, continuous: true, requires: ['broom', 'flying-area'], development: true }),
  a({ id: 'duel-practice', label: 'Treino de duelo', bucket: 'training', engine: { kind: 'train', activityId: 'duel-practice' }, attention: 'full', physical: 2, magical: 2, duration: { min: 30, default: 60, max: 180 }, continuous: true, requires: ['practice-space', 'partner'], development: true }),
  a({ id: 'reflection', label: 'Reflexão sobre experiências', bucket: 'study', engine: { kind: 'train', activityId: 'reflection' }, attention: 'partial', physical: 0, magical: 0, canBeSecondary: true, duration: { min: 15, default: 30, max: 90 }, development: true }),
  a({ id: 'teaching', label: 'Ensinar outras pessoas', bucket: 'social', engine: { kind: 'train', activityId: 'teaching-practice' }, attention: 'full', physical: 0, magical: 1, duration: { min: 30, default: 60, max: 180 }, requires: ['partner'], development: true }),
  // Pesquisa e projetos
  a({ id: 'research', label: 'Pesquisa', bucket: 'research', engine: { kind: 'train', activityId: 'research' }, attention: 'full', physical: 0, magical: 1, duration: { min: 30, default: 120, max: 360 }, requires: ['books'], development: true, description: 'Pesquisa avançada e descobertas: etapa 15. Aqui só tempo e desenvolvimento intelectual.' }),
  a({ id: 'project-work', label: 'Trabalho em projeto', bucket: 'research', engine: { kind: 'time' }, attention: 'full', physical: 0, magical: 0, duration: { min: 30, default: 120, max: 480 }, development: true, description: 'Registra tempo investido; não gera descobertas sem motor de resolução.' }),
  // Outros
  a({ id: 'work', label: 'Trabalho', bucket: 'work', engine: { kind: 'time' }, attention: 'full', physical: 1, magical: 0, duration: { min: 60, default: 480, max: 720 }, description: 'Profissões: etapa 17.' }),
  a({ id: 'travel', label: 'Deslocamento', bucket: 'travel', engine: { kind: 'time' }, attention: 'partial', physical: 1, magical: 0, canHost: true, duration: { min: 5, default: 30, max: 1440 }, continuous: true }),
  a({ id: 'equipment-care', label: 'Organizar equipamentos', bucket: 'other', engine: { kind: 'time' }, attention: 'partial', physical: 0, magical: 0, canHost: true, duration: { min: 10, default: 30, max: 120 } }),
  a({ id: 'direct-training', label: 'Treino direto', bucket: 'training', engine: { kind: 'none' }, attention: 'full', physical: 1, magical: 1, duration: { min: 5, default: 60, max: 960 }, continuous: true, interruptible: false, description: 'Treino executado por comando direto do motor; o efeito já foi aplicado, o calendário só registra o tempo ocupado.' }),
  a({ id: 'direct-rest', label: 'Descanso direto', bucket: 'rest', engine: { kind: 'none' }, attention: 'none', physical: 0, magical: 0, duration: { min: 5, default: 60, max: 1440 }, continuous: true, description: 'Descanso executado por comando direto do motor; o efeito já foi aplicado.' }),
  a({ id: 'test-event', label: 'Acontecimento de teste', bucket: 'other', engine: { kind: 'time' }, attention: 'full', physical: 0, magical: 0, duration: { min: 5, default: 60, max: 600 }, description: 'Usado apenas em testes e demonstrações identificadas.' }),
  // Escola (etapa 10): detenção é tempo supervisionado, sem ganho de conhecimento.
  a({ id: 'detention', label: 'Detenção', bucket: 'other', engine: { kind: 'time' }, attention: 'partial', physical: 1, magical: 0, duration: { min: 30, default: 120, max: 240 }, continuous: true, description: 'Tarefa supervisionada fora do horário (consequência disciplinar).' }),
  ...SUBJECTS.flatMap(schoolTimeActivities),
];

const BY_ID = new Map(TIME_ACTIVITIES.map((x) => [x.id, x]));
export const findTimeActivity = (id: string): TimeActivityDefinition | undefined => BY_ID.get(id);

/** Compatibilidade de multitarefa (§26): sem atenção dupla integral, sem sono, sem esforço físico somado alto. */
export function multitaskCompatible(host: TimeActivityDefinition, secondary: TimeActivityDefinition): boolean {
  if (host.engine.kind === 'sleep' || secondary.engine.kind === 'sleep') return false;
  if (!host.canHost || !secondary.canBeSecondary) return false;
  if (host.attention === 'full' || secondary.attention === 'full') return false;
  if (host.physical + secondary.physical > 2) return false;
  if (host.magical + secondary.magical > 1) return false;
  return true;
}
