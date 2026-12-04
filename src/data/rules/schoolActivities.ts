/**
 * Atividades acadêmicas geradas por disciplina (etapa 10). Três por disciplina:
 *  - `lesson-<id>`: aula com professor (teoria e prática na proporção típica da disciplina);
 *  - `study-<id>`: estudo teórico individual (leitura, anotações, revisão);
 *  - `practice-<id>`: prática individual (exercícios, execução repetida).
 *
 * São atividades comuns do motor da etapa 3: o ganho vem da curva de rendimentos decrescentes, da
 * fadiga, da qualidade, da orientação e dos atributos — nunca de multiplicador por disciplina. A
 * distribuição de esforço mistura um perfil teórico e o perfil prático da disciplina.
 */
import { AFFINITY_AREA_IDS, type AffinityAreaId, type AttributeId } from '@/types/creationEnums';
import { SUBJECTS, knowledgeSubjectOf, lessonActivityId, practiceActivityId, studyActivityId, type SubjectDefinition } from '@/data/school/subjects';
import type { ActivityDefinition } from './activities';

export const SCHOOL_ACTIVITIES_VERSION = '0.10.0-1';

const THEORY: Partial<Record<AttributeId, number>> = { intelligence: 0.5, wisdom: 0.2, magicalAffinity: 0.15, willpower: 0.15 };
const PRACTICE_WEIGHTS = [0.5, 0.3, 0.2];
/** Disciplinas sem execução mágica nas aulas (prática = exercícios, observação, cálculo). */
const NON_MAGICAL = new Set(['history', 'astronomy', 'arithmancy', 'runes', 'muggle-studies']);

function blend(theoryShare: number, s: SubjectDefinition): Partial<Record<AttributeId, number>> {
  const out: Partial<Record<AttributeId, number>> = {};
  for (const [a, w] of Object.entries(THEORY) as [AttributeId, number][]) out[a] = (out[a] ?? 0) + w * theoryShare;
  s.practiceAttrs.forEach((a, i) => {
    out[a] = (out[a] ?? 0) + (PRACTICE_WEIGHTS[i] ?? 0) * (1 - theoryShare);
  });
  // Normaliza para soma 1 (arredondado a 3 casas, resto no maior peso).
  const entries = Object.entries(out).filter(([, w]) => (w ?? 0) > 0.0005) as [AttributeId, number][];
  const total = entries.reduce((x, [, w]) => x + w, 0);
  const norm = entries.map(([a, w]): [AttributeId, number] => [a, Math.round((w / total) * 1000) / 1000]);
  const diff = Math.round((1 - norm.reduce((x, [, w]) => x + w, 0)) * 1000) / 1000;
  norm.sort((x, y) => y[1] - x[1]);
  if (norm[0]) norm[0] = [norm[0][0], Math.round((norm[0][1] + diff) * 1000) / 1000];
  return Object.fromEntries(norm);
}

const affinityOf = (s: SubjectDefinition): AffinityAreaId | undefined => ((AFFINITY_AREA_IDS as readonly string[]).includes(s.area) ? (s.area as AffinityAreaId) : undefined);
const riskOf: Partial<Record<string, number>> = { potions: 0.03, creatures: 0.04, flying: 0.06, herbology: 0.02, dada: 0.03, transfiguration: 0.01, charms: 0.01 };

function forSubject(s: SubjectDefinition): ActivityDefinition[] {
  const magical = !NON_MAGICAL.has(s.id);
  const affinityArea = affinityOf(s);
  const subject = knowledgeSubjectOf(s.id);
  const exp = s.id === 'flying' ? 'flying' : 'academic';
  const th = s.classTheory;
  return [
    {
      id: lessonActivityId(s.id), name: `Aula de ${s.name}`, category: th >= 0.6 ? 'theory' : s.id === 'flying' ? 'flight' : 'magical-practice', magical,
      description: `Aula de ${s.name} com professor: explicação, demonstração e exercícios na proporção da disciplina.`,
      distribution: blend(th, s), productiveHours: 3,
      loads: { physical: s.id === 'flying' ? 0.8 : s.id === 'herbology' || s.id === 'creatures' ? 0.4 : 0.1, mental: 0.5 + 0.4 * th, magical: magical ? 0.6 * (1 - th) : 0 },
      // Em aula a maior parte do tempo é explicação e tentativas curtas: gasto de energia mágica baixo.
      energyFactor: magical ? 0.12 * (1 - th) : 0, risk: riskOf[s.id] ?? 0, consolidationShare: 0.45,
      ...(affinityArea ? { affinityArea } : {}),
      knowledge: { area: s.area, theory: th, practice: 1 - th, defaultSubject: subject },
      experience: exp,
    },
    {
      id: studyActivityId(s.id), name: `Estudo de ${s.name}`, category: 'theory', magical: false,
      description: `Estudo individual de ${s.name}: leitura, anotações e revisão do conteúdo.`,
      distribution: blend(0.9, s), productiveHours: 3, loads: { physical: 0.05, mental: 1, magical: 0 }, energyFactor: 0, risk: 0, consolidationShare: 0.5,
      ...(affinityArea ? { affinityArea } : {}),
      knowledge: { area: s.area, theory: 0.95, practice: 0.05, defaultSubject: subject },
      experience: 'academic',
    },
    {
      id: practiceActivityId(s.id), name: `Prática de ${s.name}`, category: s.id === 'flying' ? 'flight' : magical ? 'magical-practice' : 'theory', magical,
      description: `Prática individual de ${s.name}: execução repetida e correção.`,
      distribution: blend(0.15, s), productiveHours: 2.5,
      loads: { physical: s.id === 'flying' ? 0.9 : 0.2, mental: 0.6, magical: magical ? 0.9 : 0 }, energyFactor: magical ? 0.8 : 0, risk: (riskOf[s.id] ?? 0) * 1.5, consolidationShare: 0.3,
      ...(affinityArea ? { affinityArea } : {}),
      knowledge: { area: s.area, theory: 0.2, practice: 0.8, defaultSubject: subject },
      experience: s.id === 'flying' ? 'flying' : magical ? 'magical-practice' : 'academic',
    },
  ];
}

export const SCHOOL_ACTIVITIES: readonly ActivityDefinition[] = SUBJECTS.flatMap(forSubject);
