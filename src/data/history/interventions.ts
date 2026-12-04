/**
 * Intervenções do protagonista na história (etapa 8 §66) e alterações históricas iniciais (§54).
 *
 * Intervenção = oportunidade REAL de agir, oferecida como escolha na narrativa quando as condições
 * valem (lugar, época, conhecimento do PROTAGONISTA — nunca o do jogador). Textos neutros: nenhum
 * diz se preserva ou altera o cânone. Resultado pelo teste de capacidade (atributos efetivos) e pelo
 * sorteio do motor (comando `narrative-resolve`, perfis de `CHECK_PROFILES`); o efeito é sempre um conjunto de efeitos validados pelo motor.
 * Acusar não prova nada (§30): sem evidência, o máximo que se consegue é um boato.
 */
import type { Condition, Effect, InterventionDef } from '@/types/history';

const self = (o: Omit<Extract<Condition, { k: 'self' }>, 'k'> = {}): Condition => ({ k: 'self', ...o, dep: 'location' });
const fact = (key: string, eq: string | boolean): Condition => ({ k: 'fact', key, eq, dep: 'required' });
const alive = (who: string): Condition => ({ k: 'alive', who, dep: 'participant' });
const knows = (key: string, min: 'rumor' | 'suspicion' | 'testimony' | 'evidence' = 'suspicion'): Condition => ({ k: 'knows', holder: 'self', key, min, dep: 'knowledge' });
const dates = (after: [number, number, number], before: [number, number, number]): Condition => ({ k: 'date', after: { year: after[0], month: after[1], day: after[2] }, before: { year: before[0], month: before[1], day: before[2] }, dep: 'temporal' });
const learn = (holders: string[], key: string, belief: 'rumor' | 'suspicion' | 'testimony' | 'evidence'): Effect => ({ e: 'knowledge', holders, key, belief });
const AT_HOGWARTS = self({ atSchool: true, schoolId: ['hogwarts'] });

export const INTERVENTIONS: InterventionDef[] = [
  {
    id: 'int.observe-scabbers', eventIds: ['hist.sirius-escape', 'hist.pettigrew-revealed'], approach: 'observe',
    label: 'Observar com atenção o rato de estimação de um colega',
    prompt: 'O rato velho de um aluno da Grifinória vive escondido nos bolsos do dono e não envelhece como os outros. Algo nele chama a atenção.',
    requires: { all: [AT_HOGWARTS, alive('char.peter-pettigrew'), fact('pettigrew.disguise', 'rat'), { not: knows('pettigrew-is-scabbers') }, dates([1991, 9, 1], [1994, 6, 1])] },
    check: { profile: 'investigation', difficulty: 3 },
    success: { effects: [learn(['self'], 'pettigrew-is-scabbers', 'suspicion')], text: 'Detalhes que ninguém repara: falta um dedo numa das patas, e o bicho tem idade demais para um rato. Fica uma suspeita difícil de explicar.', scale: 'individual' },
    failure: { effects: [], text: 'É só um rato velho e preguiçoso, ao que parece. Nada que chame a atenção por enquanto.', scale: 'individual' },
    retryDays: 30,
  },
  {
    id: 'int.report-scabbers', eventIds: ['hist.scabbers-investigated', 'hist.sirius-exonerated'], approach: 'report',
    label: 'Levar a suspeita sobre o rato a um professor',
    prompt: 'A suspeita sobre o rato não sai da cabeça. Um professor poderia examinar o bicho — se acreditar.',
    requires: { all: [AT_HOGWARTS, knows('pettigrew-is-scabbers'), alive('char.peter-pettigrew'), fact('pettigrew.disguise', 'rat'), alive('char.albus-dumbledore')] },
    check: { profile: 'social', difficulty: 3 },
    success: { effects: [learn(['char.minerva-mcgonagall', 'char.albus-dumbledore'], 'pettigrew-is-scabbers', 'suspicion')], text: 'A professora escuta sem interromper, franze a testa e diz que vai levar o assunto ao diretor. Não promete nada.', scale: 'local' },
    failure: { effects: [learn(['char.minerva-mcgonagall'], 'pettigrew-is-scabbers', 'rumor')], text: 'A professora ouve com paciência e conclui que é imaginação de quem chegou há pouco ao mundo bruxo. A conversa termina com um conselho de ir dormir cedo.', scale: 'individual' },
    retryDays: 60,
  },
  {
    id: 'int.accuse-scabbers', eventIds: ['hist.pettigrew-flees-early'], approach: 'warn',
    label: 'Contar em voz alta, na sala comunal, o que você acha do rato',
    prompt: 'Dizer a todos o que você suspeita resolveria o assunto de uma vez — ou não.',
    requires: { all: [AT_HOGWARTS, knows('pettigrew-is-scabbers'), alive('char.peter-pettigrew'), fact('pettigrew.disguise', 'rat')] },
    check: null,
    success: { effects: [learn(['public-school'], 'pettigrew-is-scabbers', 'rumor'), { e: 'fact', key: 'pettigrew.alarmed', value: true }], text: 'Alguns riem, outros acham graça da teoria. O dono do rato fica ofendido. Ninguém leva a sério — mas a história corre os dormitórios.', scale: 'interpersonal' },
    failure: { effects: [], text: '', scale: 'individual' },
    retryDays: null,
  },
  {
    id: 'int.intercept-diary', eventIds: ['hist.diary-planted', 'hist.chamber-1992'], approach: 'investigate',
    label: 'Prestar atenção no homem loiro que mexe nos livros de uma aluna na livraria',
    prompt: 'Na livraria cheia, um bruxo elegante remexe o caldeirão de livros de uma menina ruiva. Ninguém mais parece ver.',
    requires: { all: [self({ reachable: true, schoolId: ['hogwarts'] }), { k: 'artifact', id: 'inst.riddle-diary', owner: ['char.lucius-malfoy'], state: ['intact'], dep: 'resource' }, dates([1992, 8, 1], [1992, 8, 31])] },
    check: { profile: 'stealth', difficulty: 6 },
    success: { effects: [{ e: 'artifact', id: 'inst.riddle-diary', owner: 'self', location: 'self' }, learn(['self'], 'diary-danger', 'rumor')], text: 'Quando o homem se afasta, sobra entre os livros da menina um caderno velho de capa preta que não estava lá antes. Agora ele está com você.', scale: 'individual' },
    failure: { effects: [], text: 'A multidão empurra, alguém pisa no seu pé, e quando você olha de novo o homem já foi embora.', scale: 'individual' },
    retryDays: null,
  },
  {
    id: 'int.give-diary-dumbledore', eventIds: ['hist.diary-studied'], approach: 'report',
    label: 'Entregar o diário estranho ao diretor',
    prompt: 'O diário encontrado na livraria escreve de volta quando alguém escreve nele. Isso não parece normal.',
    requires: { all: [{ k: 'artifact', id: 'inst.riddle-diary', owner: ['self'], state: ['intact', 'hidden'], dep: 'resource' }, alive('char.albus-dumbledore'), self({ reachable: true })] },
    check: null,
    success: { effects: [{ e: 'artifact', id: 'inst.riddle-diary', owner: 'char.albus-dumbledore', location: 'loc.headmasters-office' }, learn(['char.albus-dumbledore'], 'diary-danger', 'evidence')], text: 'O diretor reconhece o nome na primeira página e fica muito tempo calado. Agradece, guarda o diário e pede que você não conte a ninguém.', scale: 'local' },
    failure: { effects: [], text: '', scale: 'individual' },
    retryDays: null,
  },
  {
    id: 'int.warn-cedric', eventIds: ['hist.third-task', 'hist.cedric-death'], approach: 'warn',
    label: 'Procurar o campeão de Hogwarts e falar da taça',
    prompt: 'Falta pouco para a última tarefa. O que você desconfia sobre a taça não é algo fácil de dizer a ninguém.',
    requires: { all: [AT_HOGWARTS, knows('cup-portkey'), alive('char.cedric-diggory'), fact('triwizard.cedric-champion', true), dates([1995, 5, 1], [1995, 6, 24])] },
    check: { profile: 'social', difficulty: 6 },
    success: { effects: [{ e: 'fact', key: 'cedric.wary', value: true }, learn(['char.cedric-diggory'], 'cup-portkey', 'rumor')], text: 'Cedrico ouve com educação e um meio sorriso, mas guarda o aviso. Promete, pelo menos, não tocar em nada sem pensar duas vezes.', scale: 'interpersonal' },
    failure: { effects: [], text: 'Cedrico agradece a preocupação com gentileza e volta para o treino. Não parece ter levado a sério.', scale: 'individual' },
    retryDays: 7,
  },
  {
    id: 'int.report-impostor', eventIds: ['hist.impostor-exposed', 'hist.champions-chosen'], approach: 'report',
    label: 'Contar ao diretor o que você estranha no professor de Defesa',
    prompt: 'O professor de Defesa bebe de um frasco a toda hora e às vezes parece não saber coisas que deveria saber.',
    requires: { all: [AT_HOGWARTS, knows('moody-impostor'), fact('crouch-jr.impersonating', true), alive('char.albus-dumbledore')] },
    check: { profile: 'social', difficulty: 12 },
    success: { effects: [learn(['char.albus-dumbledore'], 'moody-impostor', 'suspicion')], text: 'O diretor escuta com atenção, sem sorrir, e agradece. Diz apenas que vai "observar com cuidado".', scale: 'local' },
    failure: { effects: [], text: 'O diretor ouve, pondera e lembra que conhece Olho-Tonto há décadas. Pede que você não espalhe isso.', scale: 'individual' },
    retryDays: 30,
  },
  {
    id: 'int.warn-dumbledore-ring', eventIds: ['hist.ring-curse', 'hist.dumbledore-death'], approach: 'warn',
    label: 'Escrever ao diretor sobre um anel antigo',
    prompt: 'Há um aviso que você não sabe explicar de onde veio: um anel antigo, com uma pedra negra, não deve ser posto no dedo.',
    requires: { all: [self({ reachable: true }), knows('ring-curse'), alive('char.albus-dumbledore'), { k: 'artifact', id: 'inst.gaunt-ring', state: ['intact', 'hidden', 'lost'], dep: 'resource' }, dates([1995, 9, 1], [1996, 6, 30])] },
    check: { profile: 'social', difficulty: 6 },
    success: { effects: [{ e: 'fact', key: 'dumbledore.warned-ring', value: true }], text: 'A resposta chega dias depois, curta e cordial: o diretor agradece o aviso "curioso" e diz que vai se lembrar dele.', scale: 'individual' },
    failure: { effects: [], text: 'A carta volta sem resposta, ou a resposta não diz nada. Talvez nunca tenha sido lida com atenção.', scale: 'individual' },
    retryDays: 60,
  },
];

/** Alterações históricas iniciais (modo "história alternativa", §54). Validadas contra a data de início. */
export interface InitialAlteration {
  id: string;
  label: string;
  description: string;
  /** Data em que a divergência acontece (antes do início da campanha). */
  at: { year: number; month: number; day: number };
  effects: Effect[];
  /** Acontecimentos canônicos que deixam de acontecer como no original. */
  overrides: { eventId: string; status: 'prevented' | 'altered' | 'replaced'; outcome: string; reason: string }[];
  incompatible: string[];
}

export const INITIAL_ALTERATIONS: InitialAlteration[] = [
  {
    id: 'alt.sirius-tried-1981', label: 'Sirius Black teve julgamento em 1981',
    description: 'Pettigrew foi encontrado e julgado; Sirius nunca foi para Azkaban.',
    at: { year: 1981, month: 12, day: 1 },
    effects: [
      { e: 'person', who: 'char.sirius-black', legal: 'exonerated', location: 'loc.grimmauld-place' },
      { e: 'person', who: 'char.peter-pettigrew', legal: 'imprisoned', location: 'loc.azkaban' },
      { e: 'fact', key: 'pettigrew.disguise', value: 'exposed' },
      { e: 'knowledge', holders: ['public'], key: 'sirius-innocent', belief: 'confirmed' },
    ],
    overrides: [{ eventId: 'hist.sirius-arrested', status: 'altered', outcome: 'tried', reason: 'Alteração inicial: houve julgamento e Pettigrew foi condenado.' }],
    incompatible: [],
  },
  {
    id: 'alt.stone-destroyed-early', label: 'A Pedra Filosofal foi destruída antes de 1991',
    description: 'Os Flamel decidiram destruir a Pedra anos antes; ela nunca foi levada a Hogwarts.',
    at: { year: 1989, month: 1, day: 1 },
    effects: [{ e: 'artifact', id: 'inst.philosophers-stone', state: 'destroyed', means: 'owner-decision' }, { e: 'goal', id: 'goal.voldemort-stone', status: 'impossible', reason: 'A Pedra já não existia.' }],
    overrides: [],
    incompatible: [],
  },
  {
    id: 'alt.diary-destroyed-early', label: 'O diário de Riddle foi destruído antes de 1991',
    description: 'Um acidente com fogo maldito na Mansão Malfoy consumiu o diário guardado por Lúcio.',
    at: { year: 1988, month: 6, day: 1 },
    effects: [{ e: 'artifact', id: 'inst.riddle-diary', state: 'destroyed', means: 'fiendfyre' }],
    overrides: [],
    incompatible: [],
  },
  {
    id: 'alt.regulus-survived', label: 'Régulo Black sobreviveu à caverna',
    description: 'Monstro conseguiu tirar Régulo da caverna; ele vive escondido no exterior.',
    at: { year: 1979, month: 12, day: 1 },
    effects: [{ e: 'person', who: 'char.regulus-black', alive: true, legal: 'hiding', location: '' }],
    overrides: [{ eventId: 'hist.regulus-locket', status: 'altered', outcome: 'survived', reason: 'Alteração inicial: Régulo sobreviveu.' }],
    incompatible: [],
  },
];
