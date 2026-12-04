/**
 * Regulamento escolar (etapa 10, §128–§135). Dados estáticos; o que vale numa campanha depende da
 * época (regras extraordinárias só existem enquanto a situação histórica existe — `when`).
 *
 * Violações NÃO são descobertas automaticamente: a descoberta depende de testemunhas, evidências e
 * de quem estava por perto (motor em `engine/school/discipline.ts`). Consequências são proporcionais.
 */

export type RuleSeverity = 1 | 2 | 3 | 4 | 5;

export interface SchoolRule {
  id: string;
  name: string;
  description: string;
  severity: RuleSeverity;
  /** Situação histórica em que a regra existe (fato da linha temporal ou presença de alguém na equipe). */
  when?: { fact?: [string, string | boolean]; artifactAt?: [string, string] };
  /** Lugar onde a infração costuma acontecer (para testemunhas e rondas). */
  place: string;
}

export const SCHOOL_RULES: readonly SchoolRule[] = [
  { id: 'curfew', name: 'Toque de recolher', description: 'Estudantes ficam nas salas comunais depois do horário noturno, salvo aula ou autorização.', severity: 2, place: 'corridors' },
  { id: 'forbidden-forest', name: 'Floresta Proibida', description: 'Estudantes não entram na floresta sem um professor ou funcionário.', severity: 3, place: 'forbidden-forest' },
  { id: 'corridor-magic', name: 'Magia nos corredores', description: 'Feitiços entre aulas, nos corredores, são proibidos.', severity: 1, place: 'corridors' },
  { id: 'attack-student', name: 'Agressão mágica a colega', description: 'Atacar outro estudante com magia.', severity: 4, place: 'corridors' },
  { id: 'unsupervised-duel', name: 'Duelo sem supervisão', description: 'Duelar fora de clube ou aula supervisionada.', severity: 3, place: 'corridors' },
  { id: 'restricted-section', name: 'Seção Reservada sem autorização', description: 'Retirar ou ler livros reservados sem bilhete assinado.', severity: 3, place: 'library' },
  { id: 'other-common-room', name: 'Invasão de sala comunal', description: 'Entrar em sala comunal de outra casa sem convite.', severity: 2, place: 'common-room' },
  { id: 'out-of-bounds', name: 'Área proibida', description: 'Entrar em salas ou passagens vedadas a estudantes.', severity: 2, place: 'corridors' },
  { id: 'hogsmeade-without-permission', name: 'Hogsmeade sem autorização', description: 'Ir ao povoado sem a autorização assinada ou fora dos fins de semana marcados.', severity: 3, place: 'hogsmeade' },
  { id: 'cheating', name: 'Cola e plágio', description: 'Copiar deveres ou usar meios proibidos em avaliações.', severity: 3, place: 'classroom' },
  { id: 'disrespect', name: 'Desrespeito a professor', description: 'Desrespeitar ou desobedecer abertamente um professor.', severity: 2, place: 'classroom' },
  { id: 'skipping-class', name: 'Faltar à aula sem motivo', description: 'Ausência injustificada.', severity: 1, place: 'classroom' },
  { id: 'dangerous-items', name: 'Objetos proibidos', description: 'Trazer itens da lista proibida pelo zelador.', severity: 1, place: 'corridors' },
  { id: 'third-floor', name: 'Corredor do terceiro andar', description: 'O corredor do lado direito do terceiro andar está interditado neste ano.', severity: 3, place: 'corridors', when: { artifactAt: ['inst.philosophers-stone', 'loc.hogwarts'] } },
  { id: 'escort-rule', name: 'Escolta entre aulas', description: 'Enquanto a ameaça no castelo durar, estudantes andam acompanhados por professores entre as aulas.', severity: 2, place: 'corridors', when: { fact: ['chamber.open', true] } },
  { id: 'educational-decrees', name: 'Decretos educacionais', description: 'Grupos e reuniões estudantis precisam de autorização da Alta Inquisidora.', severity: 3, place: 'corridors', when: { fact: ['umbridge.hogwarts', true] } },
];

export const RULE_BY_ID: ReadonlyMap<string, SchoolRule> = new Map(SCHOOL_RULES.map((r) => [r.id, r]));

/** Consequências possíveis (§130–§132): suspensão e expulsão só por decisão da direção (contrato). */
export const DISCIPLINARY_ACTIONS = {
  points: 'Perda de pontos da casa',
  detention: 'Detenção (tarefa supervisionada fora do horário)',
  warning: 'Advertência registrada',
  'letter-home': 'Carta aos responsáveis',
  'confiscation': 'Objeto confiscado',
  suspension: 'Suspensão (decisão da direção; não automática)',
  expulsion: 'Expulsão (decisão da direção e do conselho; nunca automática)',
} as const;
export type DisciplinaryActionId = keyof typeof DISCIPLINARY_ACTIONS;

/** Tarefas de detenção por época/autoridade (narração). */
export const DETENTION_TASKS = [
  'Polir troféus na sala de troféus, sem magia',
  'Organizar fichas antigas do zelador',
  'Ajudar nas estufas depois do horário',
  'Copiar linhas por horas a fio',
  'Limpar caldeirões nas masmorras',
  'Acompanhar o guarda-caça numa tarefa noturna nos terrenos',
];
