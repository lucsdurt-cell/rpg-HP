/**
 * Catálogo de ações suportadas pelo mestre narrativo (etapa 6, §43). Extensível por etapa:
 * novas etapas registram novas ações aqui. A IA NUNCA inventa comandos fora deste catálogo — uma
 * proposta com `actionId` desconhecido é rejeitada pelo validador.
 *
 * `resolution`:
 *  - automatic: sem teste (§46); reação e consequência podem depender de outras verificações;
 *  - check: teste de capacidade pelo motor (comando `ability-check`, fluxo aleatório `narrative`);
 *  - time-activity: atividade do motor temporal (efeitos mecânicos pelo `time-block`);
 *  - time-advance: avanço do tempo da etapa 4 (com prévia/confirmação nas regras existentes);
 *  - time-command: comando temporal existente (rotinas, projetos);
 *  - memory: comando de memória existente (nota do personagem, promessa);
 *  - scene: muda de cena/local (deslocamento também passa pelo tempo);
 *  - meta: instrução ao mestre, nunca passa o tempo;
 *  - unsupported: depende de etapa futura (§42) — só a parte narrativa suportada acontece;
 *  - impossible: alteração inválida do mundo (§41), p. ex. criar objetos declarando que existem.
 */
import type { Approach, IntentTag } from '@/services/validation/narrativeSchemas';

export const ACTION_CATALOG_VERSION = '0.6.0';

export type ActionResolution = 'automatic' | 'check' | 'time-activity' | 'time-advance' | 'time-command' | 'memory' | 'scene' | 'meta' | 'unsupported' | 'impossible';

export interface ActionDefinition {
  id: string;
  /** Tipo (§36): fala, pergunta, movimento… */
  type: string;
  label: string;
  description: string;
  approach: Approach;
  tags: IntentTag[];
  parameters: string[];
  prerequisites: string[];
  restrictions: string[];
  /** Custos conhecidos (texto); custos reais vêm do motor. */
  costs: string;
  /** Duração padrão em minutos do mundo (0 = instantâneo dentro da cena). */
  minutes: number;
  /** Serviço responsável. */
  service: 'narrative' | 'mechanics' | 'time' | 'memory';
  resolution: ActionResolution;
  /** Perfil de teste (`CHECK_PROFILES`) e dificuldade padrão quando `resolution = check`. */
  check?: { profile: string; difficulty: 'trivial' | 'easy' | 'moderate' | 'hard' | 'very-hard' | 'extreme' | 'legendary' };
  /** Atividade do calendário (data/time/activityCatalog) quando `resolution = time-activity`. */
  activityId?: string;
  /** Etapa futura que completa a ação (§42). */
  futureStage?: number;
  /** Precisa de um interlocutor presente. */
  needsTarget: boolean;
  outcomes: string[];
  events: string[];
  version: string;
}

const V = ACTION_CATALOG_VERSION;
const base = { parameters: [] as string[], prerequisites: [] as string[], restrictions: [] as string[], costs: 'Nenhum custo mecânico conhecido.', version: V };

const def = (d: Omit<ActionDefinition, 'parameters' | 'prerequisites' | 'restrictions' | 'costs' | 'version'> & Partial<ActionDefinition>): ActionDefinition => ({ ...base, ...d });

export const ACTION_CATALOG: readonly ActionDefinition[] = [
  // Fala e interação social -------------------------------------------------------------
  def({ id: 'say', type: 'fala', label: 'Dizer algo', description: 'Uma fala do protagonista, preservada literalmente.', approach: 'talk', tags: [], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['reação dos presentes'], events: ['dialogue'] }),
  def({ id: 'ask', type: 'pergunta', label: 'Perguntar', description: 'Fazer uma pergunta a alguém presente.', approach: 'investigate', tags: ['investigative'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: true, outcomes: ['resposta', 'resposta evasiva', 'recusa'], events: ['dialogue'] }),
  def({ id: 'persuade', type: 'ação social', label: 'Tentar convencer', description: 'Convencer alguém; o resultado depende da pessoa e da situação.', approach: 'talk', tags: ['diplomatic'], minutes: 10, service: 'mechanics', resolution: 'check', check: { profile: 'social', difficulty: 'moderate' }, needsTarget: true, outcomes: ['convence', 'convence em parte', 'recusa'], events: ['decision'] }),
  def({ id: 'negotiate', type: 'negociação', label: 'Negociar', description: 'Propor condições ou um acordo.', approach: 'negotiate', tags: ['diplomatic', 'rational'], minutes: 15, service: 'mechanics', resolution: 'check', check: { profile: 'social', difficulty: 'moderate' }, needsTarget: true, outcomes: ['acordo', 'contraproposta', 'recusa'], events: ['decision'] }),
  def({ id: 'deceive', type: 'ação social', label: 'Mentir ou inventar uma desculpa', description: 'Enganar alguém. Pode funcionar, falhar ou ser descoberto.', approach: 'deceive', tags: ['deceptive', 'risky'], minutes: 5, service: 'mechanics', resolution: 'check', check: { profile: 'deception', difficulty: 'moderate' }, needsTarget: true, outcomes: ['acreditam', 'desconfiam', 'descobrem'], events: ['decision'] }),
  def({ id: 'joke', type: 'brincadeira', label: 'Fazer uma piada', description: 'Humor, sarcasmo, ironia ou imitação. Cada pessoa reage de um jeito.', approach: 'joke', tags: ['humorous'], minutes: 5, service: 'mechanics', resolution: 'check', check: { profile: 'humor', difficulty: 'easy' }, needsTarget: false, outcomes: ['risos', 'indiferença', 'irritação'], events: ['dialogue'] }),
  def({ id: 'provoke', type: 'provocação', label: 'Provocar', description: 'Provocar alguém de propósito.', approach: 'provoke', tags: ['provocative', 'risky'], minutes: 5, service: 'mechanics', resolution: 'check', check: { profile: 'social', difficulty: 'easy' }, needsTarget: true, outcomes: ['irritação', 'troco', 'ignorado'], events: ['dialogue'] }),
  def({ id: 'apologize', type: 'ação social', label: 'Pedir desculpas', description: 'Desculpar-se (nunca obrigatório).', approach: 'talk', tags: ['kind'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['aceitam', 'ignoram'], events: ['dialogue'] }),
  def({ id: 'help', type: 'interação', label: 'Ajudar', description: 'Oferecer ajuda a alguém.', approach: 'help', tags: ['kind'], minutes: 15, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['aceitam', 'recusam'], events: ['dialogue'] }),
  def({ id: 'refuse', type: 'ação social', label: 'Recusar', description: 'Recusar um pedido, convite ou proposta.', approach: 'avoid', tags: [], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['aceitam a recusa', 'insistem'], events: ['decision'] }),
  def({ id: 'accept', type: 'ação social', label: 'Aceitar', description: 'Aceitar um pedido, convite ou proposta.', approach: 'direct', tags: [], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['acordo registrado'], events: ['decision'] }),
  def({ id: 'change-subject', type: 'fala', label: 'Mudar de assunto', description: 'Desviar a conversa.', approach: 'change-subject', tags: [], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['acompanham', 'estranham'], events: ['dialogue'] }),
  def({ id: 'promise', type: 'ação social', label: 'Prometer', description: 'Fazer uma promessa a alguém presente (registrada na memória e lembrada).', approach: 'talk', tags: ['kind'], minutes: 5, service: 'memory', resolution: 'memory', needsTarget: true, outcomes: ['promessa registrada'], events: ['promise'] }),
  def({ id: 'challenge', type: 'desafio', label: 'Desafiar alguém', description: 'Fazer o desafio e receber a reação. A disputa em si depende de sistemas futuros.', approach: 'challenge', tags: ['risky', 'provocative'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: true, outcomes: ['aceitam', 'recusam', 'riem'], events: ['dialogue'] }),

  // Observação, investigação, movimento ---------------------------------------------------
  def({ id: 'observe', type: 'observação', label: 'Observar', description: 'Prestar atenção no ambiente e nas pessoas.', approach: 'observe', tags: ['cautious'], minutes: 10, service: 'mechanics', resolution: 'check', check: { profile: 'perception', difficulty: 'easy' }, needsTarget: false, outcomes: ['detalhes', 'nada relevante'], events: [] }),
  def({ id: 'investigate', type: 'investigação', label: 'Investigar', description: 'Procurar pistas ou informações com método.', approach: 'investigate', tags: ['investigative', 'rational'], minutes: 30, service: 'mechanics', resolution: 'check', check: { profile: 'investigation', difficulty: 'moderate' }, needsTarget: false, outcomes: ['informação', 'pista', 'nada'], events: ['discovery'] }),
  def({ id: 'sneak', type: 'movimento', label: 'Agir com discrição', description: 'Mover-se ou agir sem chamar atenção.', approach: 'avoid', tags: ['cautious'], minutes: 10, service: 'mechanics', resolution: 'check', check: { profile: 'stealth', difficulty: 'moderate' }, needsTarget: false, outcomes: ['passa despercebido', 'notado'], events: [] }),
  def({ id: 'move', type: 'movimento', label: 'Ir para outro lugar', description: 'Deslocar-se; o tempo do trajeto passa pelo calendário.', approach: 'direct', tags: [], parameters: ['destino'], minutes: 20, service: 'time', resolution: 'scene', needsTarget: false, outcomes: ['nova cena'], events: ['travel'] }),
  def({ id: 'leave', type: 'movimento', label: 'Ir embora', description: 'Retirar-se da situação (com ou sem explicações).', approach: 'leave', tags: [], minutes: 5, service: 'narrative', resolution: 'scene', needsTarget: false, outcomes: ['cena encerrada'], events: [] }),
  def({ id: 'flee', type: 'movimento', label: 'Fugir', description: 'Sair às pressas.', approach: 'flee', tags: ['impulsive'], minutes: 5, service: 'mechanics', resolution: 'check', check: { profile: 'physical', difficulty: 'easy' }, needsTarget: false, outcomes: ['escapa', 'alcançado'], events: [] }),
  def({ id: 'interact-object', type: 'interação', label: 'Mexer em algo', description: 'Interagir com um objeto comum e acessível.', approach: 'experiment', tags: ['creative'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['nada especial', 'detalhe'], events: [] }),

  // Passivas ----------------------------------------------------------------------------
  def({ id: 'wait', type: 'espera', label: 'Esperar', description: 'Esperar e ver o que acontece. O mundo continua.', approach: 'wait', tags: ['passive'], minutes: 15, service: 'time', resolution: 'automatic', needsTarget: false, outcomes: ['o mundo segue'], events: [] }),
  def({ id: 'stay-silent', type: 'espera', label: 'Ficar em silêncio', description: 'Não dizer nada.', approach: 'nothing', tags: ['passive'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['os outros decidem'], events: [] }),
  def({ id: 'ignore', type: 'espera', label: 'Ignorar', description: 'Não dar atenção ao que está acontecendo.', approach: 'ignore', tags: ['passive'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['o mundo segue'], events: [] }),
  def({ id: 'continue-activity', type: 'espera', label: 'Continuar o que estava fazendo', description: 'Seguir a atividade atual.', approach: 'nothing', tags: ['passive'], minutes: 30, service: 'time', resolution: 'automatic', needsTarget: false, outcomes: ['o tempo passa'], events: [] }),

  // Atividades do calendário ----------------------------------------------------------------
  def({ id: 'study', type: 'estudo', label: 'Estudar', description: 'Estudo teórico pelo motor temporal (exige livros no local).', approach: 'study', tags: ['rational'], parameters: ['duração'], minutes: 120, service: 'time', resolution: 'time-activity', activityId: 'theory-study', needsTarget: false, outcomes: ['progresso real do motor'], events: ['training'] }),
  def({ id: 'review', type: 'estudo', label: 'Revisar', description: 'Revisão que consolida o que foi praticado.', approach: 'study', tags: ['rational'], parameters: ['duração'], minutes: 45, service: 'time', resolution: 'time-activity', activityId: 'review', needsTarget: false, outcomes: ['consolidação'], events: ['training'] }),
  def({ id: 'practice', type: 'treinamento', label: 'Treinar o corpo', description: 'Exercícios físicos pelo motor temporal.', approach: 'experiment', tags: [], parameters: ['duração'], minutes: 60, service: 'time', resolution: 'time-activity', activityId: 'physical-training', needsTarget: false, outcomes: ['progresso real do motor'], events: ['training'] }),
  def({ id: 'meditate', type: 'treinamento', label: 'Meditar', description: 'Meditação pelo motor temporal.', approach: 'rest', tags: ['cautious'], parameters: ['duração'], minutes: 30, service: 'time', resolution: 'time-activity', activityId: 'meditation', needsTarget: false, outcomes: ['progresso real do motor'], events: ['training'] }),
  def({ id: 'read', type: 'estudo', label: 'Ler por lazer', description: 'Leitura recreativa.', approach: 'rest', tags: [], parameters: ['duração'], minutes: 60, service: 'time', resolution: 'time-activity', activityId: 'leisure-reading', needsTarget: false, outcomes: ['descanso'], events: [] }),
  def({ id: 'rest', type: 'descanso', label: 'Descansar', description: 'Descanso acordado pelo motor temporal.', approach: 'rest', tags: ['passive'], parameters: ['duração'], minutes: 60, service: 'time', resolution: 'time-activity', activityId: 'rest', needsTarget: false, outcomes: ['recuperação real'], events: [] }),
  def({ id: 'sleep', type: 'descanso', label: 'Dormir', description: 'Sono pelo motor temporal.', approach: 'rest', tags: ['passive'], parameters: ['duração'], minutes: 480, service: 'time', resolution: 'time-activity', activityId: 'sleep', needsTarget: false, outcomes: ['recuperação real'], events: [] }),
  def({ id: 'eat', type: 'refeição', label: 'Comer', description: 'Refeição pelo motor temporal.', approach: 'rest', tags: [], minutes: 30, service: 'time', resolution: 'time-activity', activityId: 'meal', needsTarget: false, outcomes: ['alimentação'], events: [] }),
  def({ id: 'walk', type: 'movimento', label: 'Caminhar', description: 'Caminhada tranquila.', approach: 'rest', tags: [], minutes: 45, service: 'time', resolution: 'time-activity', activityId: 'leisure-walk', needsTarget: false, outcomes: ['descanso ativo'], events: [] }),
  def({ id: 'write-note', type: 'planejamento', label: 'Anotar no diário', description: 'Uma nota do personagem (memória da etapa 5).', approach: 'study', tags: ['rational'], minutes: 10, service: 'memory', resolution: 'memory', needsTarget: false, outcomes: ['nota registrada'], events: [] }),

  // Tempo, rotinas e projetos ---------------------------------------------------------------
  def({ id: 'advance-time', type: 'passagem temporal', label: 'Avançar o tempo', description: 'Avanço pelo motor temporal (rotinas, interrupções e relatório reais).', approach: 'wait', tags: ['passive'], parameters: ['duração ou destino'], minutes: 0, service: 'time', resolution: 'time-advance', needsTarget: false, outcomes: ['relatório do período'], events: ['advance'] }),
  def({ id: 'routine-status', type: 'alteração de rotina', label: 'Pausar ou retomar rotina', description: 'Comando temporal existente (abandonar exige confirmação na página de Rotinas).', approach: 'direct', tags: ['rational'], parameters: ['rotina', 'estado'], minutes: 0, service: 'time', resolution: 'time-command', needsTarget: false, outcomes: ['rotina alterada'], events: ['routine-change'] }),
  def({ id: 'project-status', type: 'alteração de projeto', label: 'Pausar ou retomar projeto', description: 'Comando temporal existente. Projetos abandonados não voltam.', approach: 'direct', tags: ['rational'], parameters: ['projeto', 'estado'], minutes: 0, service: 'time', resolution: 'time-command', needsTarget: false, outcomes: ['projeto alterado'], events: ['projects'] }),
  def({ id: 'project-work', type: 'alteração de projeto', label: 'Trabalhar em projeto', description: 'Tempo investido no projeto (sem descobertas inventadas).', approach: 'study', tags: ['rational'], parameters: ['projeto', 'duração'], minutes: 120, service: 'time', resolution: 'time-activity', activityId: 'project-work', needsTarget: false, outcomes: ['tempo registrado'], events: ['projects'] }),
  def({ id: 'query', type: 'consulta', label: 'Consultar', description: 'Consultar atributos, agenda, projetos ou rotinas (não passa o tempo).', approach: 'observe', tags: [], minutes: 0, service: 'narrative', resolution: 'meta', needsTarget: false, outcomes: ['informação real'], events: [] }),

  // Absurdas e experimentais (permitidas quando executáveis, §24) -------------------------
  def({ id: 'feign', type: 'atuação', label: 'Fingir', description: 'Fingir algo (desmaio, surpresa, conhecimento). Pode convencer ou não.', approach: 'absurd', tags: ['unusual', 'risky'], minutes: 5, service: 'mechanics', resolution: 'check', check: { profile: 'performance', difficulty: 'moderate' }, needsTarget: false, outcomes: ['acreditam', 'desconfiam', 'riem'], events: [] }),
  def({ id: 'perform', type: 'atuação', label: 'Fazer algo inesperado', description: 'Dançar, reverência exagerada, falar com objetos… O mundo reage.', approach: 'absurd', tags: ['unusual', 'humorous'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['risos', 'estranhamento', 'advertência'], events: [] }),
  def({ id: 'improvise', type: 'ação narrativa', label: 'Ação livre', description: 'Ação possível sem regra específica: tentativa narrada, sem efeito mecânico inventado.', approach: 'experiment', tags: ['creative'], minutes: 5, service: 'narrative', resolution: 'automatic', needsTarget: false, outcomes: ['reação contextual'], events: [] }),

  // Dependem de etapas futuras (§42) ----------------------------------------------------------
  def({ id: 'cast-spell', type: 'magia', label: 'Lançar um feitiço', description: 'Tentativa possível; a execução dominada depende do grimório.', approach: 'experiment', tags: ['risky'], minutes: 5, service: 'mechanics', resolution: 'unsupported', futureStage: 11, needsTarget: false, outcomes: ['tentativa sem efeito controlado'], events: [] }),
  def({ id: 'duel', type: 'conflito', label: 'Duelar ou lutar', description: 'O desafio pode ser feito; o combate em si depende do sistema de combate.', approach: 'challenge', tags: ['aggressive', 'risky'], minutes: 5, service: 'mechanics', resolution: 'unsupported', futureStage: 12, needsTarget: false, outcomes: ['desafio narrado'], events: [] }),
  def({ id: 'quidditch', type: 'esporte', label: 'Jogar Quadribol', description: 'Conversa e desafio narrados; a partida depende do sistema de Quadribol.', approach: 'challenge', tags: [], minutes: 5, service: 'narrative', resolution: 'unsupported', futureStage: 14, needsTarget: false, outcomes: ['desafio narrado'], events: [] }),
  def({ id: 'trade', type: 'economia', label: 'Comprar ou vender', description: 'A conversa acontece; transações dependem da economia.', approach: 'negotiate', tags: [], minutes: 10, service: 'narrative', resolution: 'unsupported', futureStage: 16, needsTarget: false, outcomes: ['conversa narrada'], events: [] }),
  def({ id: 'brew', type: 'alquimia', label: 'Preparar poções ou alquimia', description: 'Depende das pesquisas e da alquimia.', approach: 'experiment', tags: [], minutes: 5, service: 'narrative', resolution: 'unsupported', futureStage: 15, needsTarget: false, outcomes: ['tentativa narrada'], events: [] }),
  def({ id: 'transform', type: 'magia', label: 'Transformar-se', description: 'Animagia e metamorfomagia dependem da etapa 13.', approach: 'experiment', tags: [], minutes: 5, service: 'narrative', resolution: 'unsupported', futureStage: 13, needsTarget: false, outcomes: ['tentativa narrada'], events: [] }),

  // Inválida ---------------------------------------------------------------------------------
  def({ id: 'declare-reality', type: 'inválida', label: 'Declarar um fato do mundo', description: 'Criar objetos, poderes ou resultados apenas declarando que existem não é uma ação.', approach: 'absurd', tags: [], minutes: 0, service: 'narrative', resolution: 'impossible', needsTarget: false, outcomes: ['recusado sem alterar o estado'], events: [] }),
];

export const findAction = (id: string): ActionDefinition | undefined => ACTION_CATALOG.find((a) => a.id === id);
export const ACTION_IDS = ACTION_CATALOG.map((a) => a.id);
