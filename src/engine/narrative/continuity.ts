/**
 * Continuidade (etapa 7.2 §21–§24). Puro.
 *
 * Recuperação seletiva para o narrador (local ou IA), em camadas, do geral ao imediato:
 *   1. fatos críticos confirmados (data, casa, capítulo, escola, marcos, quem está presente);
 *   2. resumo hierárquico: capítulos anteriores → cenas do capítulo atual (resumos do motor);
 *   3. "não repetir": começos das últimas narrações, para evitar a mesma frase de novo.
 * Nada aqui inventa: tudo vem do estado salvo. Memórias detalhadas continuam vindo da etapa 5.
 */
import { HOUSE_LABEL, type HouseId } from '@/data/narrative/storyBeats';
import { fromWorldMinute } from '@/engine/time/calendar';
import type { CampaignRecord } from '@/services/validation/creationSchemas';
import { narrativeSubject } from './subject';
import { clip } from './text';

export interface Continuity {
  fatos: string[];
  resumo: string[];
  naoRepetir: string[];
}

const FLAG_LABEL: Record<string, string> = {
  arrived: 'chegou a Hogwarts',
  sorted: 'já passou pela Seleção',
  'feast-done': 'participou do banquete de boas-vindas',
  'first-night': 'dormiu a primeira noite no castelo',
  'school-routine': 'recebeu os horários e começou as aulas',
};

const two = (n: number) => String(n).padStart(2, '0');

export function continuityFor(c: CampaignRecord, limits = { chapters: 3, scenes: 6, repeat: 10 }): Continuity {
  const st = c.state.narrative;
  if (!st) return { fatos: [], resumo: [], naoRepetir: [] };
  const s = narrativeSubject(c);
  const d = fromWorldMinute(c.state.time.clock.now);
  const house = c.state.protagonist.education.assignedHouse as HouseId | null;
  const arc = st.arcs.find((a) => a.id === st.chapter?.arcId);
  const fatos = [
    `Data e hora no mundo: ${two(d.day)}/${two(d.month)}/${d.year}, ${two(d.hour)}:${two(d.minute)}.`,
    `${s.name}, ${s.age} anos.`,
    house ? `Casa: ${HOUSE_LABEL[house]} (definida na Seleção; não muda).` : 'Casa: ainda não definida (a Seleção não aconteceu). Não atribua casa.',
    s.inSchoolTerm ? 'Período letivo: em aulas, morando na escola.' : s.livesWithFamily ? 'Fora do período letivo: mora com a família.' : 'Fora da escola.',
    ...(st.chapter ? [`Capítulo ${st.chapter.number}: ${st.chapter.title}${st.chapter.part > 1 ? ` (parte ${st.chapter.part})` : ''}.`] : []),
    ...(arc ? [`Arco atual: ${arc.title}.`] : []),
    ...st.flags.filter((f) => FLAG_LABEL[f]).map((f) => `Já aconteceu: ${FLAG_LABEL[f]}.`),
    ...(st.scene?.pendingDecision ? [`Decisão pendente do jogador: ${st.scene.pendingDecision.prompt} Não decida por ${s.name}.`] : []),
  ];
  const chapters = st.pastChapters.slice(-limits.chapters).map((ch) => clip(`Capítulo ${ch.number} — ${ch.title}: ${ch.summary}`, 400));
  const scenes = st.pastScenes
    .filter((x) => x.chapterId === st.chapter?.id)
    .slice(-limits.scenes)
    .map((x) => clip(`${x.title} (${x.location}): ${x.summary}`, 240));
  const naoRepetir = st.reading
    .filter((b) => b.kind === 'narration')
    .slice(-limits.repeat)
    .map((b) => clip(b.text.split(/(?<=[.!?…])\s/)[0] ?? b.text, 90));
  return { fatos: fatos.map((f) => clip(f, 300)), resumo: [...chapters, ...scenes], naoRepetir };
}
