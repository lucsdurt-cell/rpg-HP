/**
 * Linha temporal CANÔNICA e acontecimentos originais modelados (etapa 8). Imutável.
 *
 * Cada acontecimento tem janela de datas com precisão explícita, participantes, causas, condições
 * do desfecho original, condições impeditivas, alternativas válidas e consequências (os únicos
 * efeitos no mundo). O cânone é o que PODERIA acontecer: com as condições satisfeitas, acontece;
 * sem elas, é adiado, impedido, alterado ou fica inviável — nunca forçado.
 *
 * Resumos, notícias e consequências são textos ORIGINAIS (sem trechos dos livros). Fontes: livro
 * (hp1…hp7) e tipo (explícito, inferido, complementar ou original do RPG).
 */
import type { Condition, ConsequenceDef, Effect, HDate, HPrecision, HistoricalEventDefinition, OutcomeDef } from '@/types/history';

export const HISTORY_LIBRARY_VERSION = '0.8.0-1';

/* ---------------- Atalhos de condição e efeito ---------------- */
const ch = (s: string) => (s.includes('.') ? s : `char.${s}`);
const alive = (w: string): Condition => ({ k: 'alive', who: ch(w), dep: 'participant' });
const exists = (w: string): Condition => ({ k: 'exists', who: ch(w), dep: 'existence' });
const dead = (w: string): Condition => ({ k: 'dead', who: ch(w), dep: 'participant' });
const legal = (w: string, ...l: string[]): Condition => ({ k: 'person', who: ch(w), legal: l, dep: 'political' });
const fact = (key: string, eq: string | boolean | number): Condition => ({ k: 'fact', key, eq, dep: 'required' });
const factIn = (key: string, ...v: (string | boolean)[]): Condition => ({ k: 'fact', key, in: v, dep: 'required' });
const happened = (id: string, ...outcome: string[]): Condition => ({ k: 'event', id, is: ['completed', 'altered', 'in-progress'], ...(outcome.length ? { outcome } : {}), dep: 'temporal' });
const intact = (id: string): Condition => ({ k: 'artifact', id, state: ['intact', 'hidden', 'lost'], dep: 'resource' });
const owner = (id: string, ...o: string[]): Condition => ({ k: 'artifact', id, owner: o, state: ['intact', 'hidden'], dep: 'resource' });
const knows = (holder: string, key: string, min: 'rumor' | 'suspicion' | 'testimony' | 'evidence' | 'confirmed' = 'suspicion'): Condition => ({ k: 'knows', holder: ch(holder), key, min, dep: 'knowledge' });
const goal = (id: string, ...is: ('active' | 'dormant' | 'achieved')[]): Condition => ({ k: 'goal', id, is, dep: 'goal' });
const all = (...c: Condition[]): Condition => ({ all: c });
const any = (...c: Condition[]): Condition => ({ any: c });
const NONE: Condition = { all: [] };

const setF = (key: string, value: string | boolean | number): Effect => ({ e: 'fact', key, value });
const kill = (w: string, cause: string): Effect => ({ e: 'person', who: ch(w), alive: false, cause });
const person = (w: string, p: { legal?: string; location?: string }): Effect => ({ e: 'person', who: ch(w), ...p });
const art = (id: string, p: { state?: 'intact' | 'destroyed' | 'lost' | 'hidden'; owner?: string; location?: string; means?: string }): Effect => ({ e: 'artifact', id, ...p });
const learn = (holders: string[], key: string, belief: 'rumor' | 'suspicion' | 'testimony' | 'evidence' | 'confirmed' | 'contested'): Effect => ({ e: 'knowledge', holders: holders.map(ch), key, belief });
const goalTo = (id: string, status: 'active' | 'dormant' | 'achieved' | 'abandoned' | 'impossible', reason = ''): Effect => ({ e: 'goal', id, status, reason });

const cq = (id: string, text: string, scale: ConsequenceDef['scale'], effects: Effect[], o: Partial<ConsequenceDef> = {}): ConsequenceDef => ({ id, text, scale, effects, visibility: 'public', ...o });

const D = (year: number, month?: number, day?: number): HDate => ({ year, ...(month ? { month } : {}), ...(day ? { day } : {}) });
const on = (year: number, month?: number, day?: number): HistoricalEventDefinition['window'] => {
  const p: HPrecision = day ? 'day' : month ? 'month' : 'year';
  return { earliest: D(year, month, day ?? (month ? 1 : undefined)), latest: day ? D(year, month, day) : month ? D(year, month, 28) : D(year, 12, 31), precision: p };
};
const span = (a: HDate, b: HDate, precision: HPrecision): HistoricalEventDefinition['window'] => ({ earliest: a, latest: b, precision });

type Def = Omit<HistoricalEventDefinition, 'resolution' | 'priority' | 'continuity' | 'implementation' | 'causes' | 'participants' | 'locationId'> &
  Partial<Pick<HistoricalEventDefinition, 'resolution' | 'priority' | 'continuity' | 'implementation' | 'causes' | 'participants' | 'locationId'>>;
const ev = (d: Def): HistoricalEventDefinition => ({ resolution: 'intermediate', priority: 0, continuity: 'books', implementation: 'modeled', causes: [], participants: [], locationId: null, ...d });
const P = (id: string, role: string, physical = true) => ({ id: ch(id), role, physical });
const src = (kind: 'explicit' | 'inferred' | 'supplement' | 'original', ...books: number[]) => ({ kind, books: books.length ? books.map((b) => `hp${b}`) : kind === 'original' ? ['original'] : ['supplement'] });

const HORCRUXES_GONE: Condition = all(
  { k: 'artifact', id: 'inst.riddle-diary', state: ['destroyed'], dep: 'resource' },
  { k: 'artifact', id: 'inst.gaunt-ring', state: ['destroyed'], dep: 'resource' },
  { k: 'artifact', id: 'inst.slytherin-locket', state: ['destroyed'], dep: 'resource' },
  { k: 'artifact', id: 'inst.hufflepuff-cup', state: ['destroyed'], dep: 'resource' },
  { k: 'artifact', id: 'inst.ravenclaw-diadem', state: ['destroyed'], dep: 'resource' },
  dead('ind.nagini'),
);
const ANY_HORCRUX: Condition = any(intact('inst.riddle-diary'), intact('inst.gaunt-ring'), intact('inst.slytherin-locket'), intact('inst.hufflepuff-cup'), intact('inst.ravenclaw-diadem'), alive('ind.nagini'));
const VOLDEMORT_BODILESS = factIn('voldemort.state', 'disembodied', 'rudimentary');

const alt = (o: OutcomeDef): OutcomeDef => o;

export const HISTORY_EVENTS: HistoricalEventDefinition[] = [
  /* ---------------- Antiguidade e sociedade bruxa ---------------- */
  ev({
    id: 'hist.hogwarts-founded', name: 'Fundação de Hogwarts', category: 'founding', period: 'Idade Média', importance: 'historical', visibility: 'public',
    summary: 'Quatro bruxos fundam uma escola nas Terras Altas da Escócia, longe dos olhos dos trouxas.',
    publicSummary: 'Godrico Gryffindor, Helga Hufflepuff, Rowena Ravenclaw e Salazar Slytherin fundam Hogwarts.',
    window: span(D(980), D(999, 12, 31), 'approx-year'), locationId: 'loc.scottish-highlands',
    participants: [P('godric-gryffindor', 'fundador'), P('helga-hufflepuff', 'fundadora'), P('rowena-ravenclaw', 'fundadora'), P('salazar-slytherin', 'fundador')],
    conditions: all(exists('godric-gryffindor'), exists('helga-hufflepuff'), exists('rowena-ravenclaw'), exists('salazar-slytherin')),
    consequences: [cq('open', 'Hogwarts passa a receber alunos.', 'historical', [setF('hogwarts.open', true)])],
    source: src('inferred', 2), loreId: 'inst.hogwarts', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.statute-of-secrecy', name: 'Estatuto Internacional de Sigilo', category: 'society', period: 'Século XVII', importance: 'international', visibility: 'public',
    summary: 'Os bruxos do mundo concordam em se esconder dos trouxas, com leis comuns de sigilo.',
    publicSummary: 'É assinado o Estatuto Internacional de Sigilo em Magia.',
    window: on(1689), conditions: NONE, consequences: [cq('secret', 'A comunidade bruxa passa a viver escondida.', 'international', [setF('secrecy.statute', true)])],
    source: src('supplement'), continuity: 'supplement', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.ministry-founded', name: 'Criação do Ministério da Magia', category: 'institution', period: 'Século XVIII', importance: 'national', visibility: 'public',
    summary: 'Surge o Ministério da Magia para governar os bruxos da Grã-Bretanha sob o sigilo.',
    publicSummary: 'O Ministério da Magia é criado.', window: on(1707), conditions: happened('hist.statute-of-secrecy'),
    consequences: [cq('ministry', 'O Ministério passa a governar a comunidade bruxa britânica.', 'national', [setF('ministry.exists', true)])],
    causes: ['hist.statute-of-secrecy'], source: src('supplement'), continuity: 'supplement', loreId: 'inst.ministry-of-magic', resolution: 'aggregate',
  }),

  /* ---------------- Grindelwald ---------------- */
  ev({
    id: 'hist.grindelwald-rise', name: 'Ascensão de Grindelwald', category: 'conflict', period: 'Décadas de 1920–1940', importance: 'international', visibility: 'public',
    summary: 'Gerardo Grindelwald reúne seguidores na Europa com a promessa de que bruxos devem governar.',
    publicSummary: 'Grindelwald ganha poder e seguidores na Europa continental.',
    window: span(D(1920), D(1929, 12, 31), 'decade'), participants: [P('gellert-grindelwald', 'líder')], conditions: alive('gellert-grindelwald'),
    consequences: [cq('power', 'A Europa bruxa entra em conflito.', 'international', [setF('grindelwald.power', 'rising')])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.chamber-1943', name: 'A Câmara Secreta é aberta (1943)', category: 'school', period: '1942–1943', importance: 'local', visibility: 'public',
    summary: 'Tom Riddle abre a Câmara Secreta; uma aluna morre e Hagrid é expulso por um crime que não cometeu.',
    publicSummary: 'Ataques em Hogwarts terminam com a morte de uma aluna; um estudante é expulso como culpado.',
    window: on(1943), locationId: 'loc.chamber-of-secrets', participants: [P('tom-riddle', 'responsável'), P('moaning-myrtle', 'vítima'), P('rubeus-hagrid', 'acusado')],
    conditions: all(alive('tom-riddle'), fact('basilisk.alive', true), fact('hogwarts.open', true)),
    consequences: [
      cq('victim', 'Uma aluna morre num banheiro do castelo.', 'local', [kill('moaning-myrtle', 'Morta pelo olhar do basilisco (1943).')]),
      cq('expelled', 'Hagrid é expulso e proibido de usar varinha.', 'individual', [person('rubeus-hagrid', { legal: 'expelled' })]),
      cq('truth', 'A verdade sobre o culpado fica escondida.', 'individual', [learn(['albus-dumbledore'], 'chamber-1943-culprit', 'suspicion')], { visibility: 'secret' }),
    ],
    source: src('explicit', 2), loreId: 'event.chamber-1943',
  }),
  ev({
    id: 'hist.grindelwald-defeated', name: 'Derrota de Grindelwald', category: 'conflict', period: '1945', importance: 'international', visibility: 'public',
    summary: 'Dumbledore vence Grindelwald em duelo e fica, em segredo, com a varinha dele.',
    publicSummary: 'Dumbledore derrota Grindelwald num duelo famoso; Grindelwald é preso.',
    window: on(1945), participants: [P('albus-dumbledore', 'vencedor'), P('gellert-grindelwald', 'derrotado')], causes: ['hist.grindelwald-rise'],
    conditions: all(alive('albus-dumbledore'), alive('gellert-grindelwald'), happened('hist.grindelwald-rise')),
    consequences: [
      cq('prison', 'Grindelwald passa a viver preso em Nurmengard.', 'international', [person('gellert-grindelwald', { legal: 'imprisoned', location: 'loc.nurmengard' }), setF('grindelwald.power', 'defeated')]),
      cq('wand', 'A varinha de sabugueiro muda de dono.', 'individual', [art('inst.elder-wand', { owner: 'char.albus-dumbledore' })], { visibility: 'secret' }),
    ],
    news: { channel: 'prophet', headline: 'Grindelwald cai: duelo encerra anos de terror', text: 'Testemunhas falam de um duelo como nunca se viu. O bruxo das trevas foi levado preso, e a Europa respira pela primeira vez em muito tempo.' },
    source: src('explicit', 7), loreId: 'event.grindelwald-defeated',
  }),

  /* ---------------- Voldemort e a Primeira Guerra ---------------- */
  ev({
    id: 'hist.first-war', name: 'Primeira Guerra Bruxa', category: 'war', period: 'Décadas de 1970–1981', importance: 'national', visibility: 'public',
    summary: 'Lorde Voldemort e os Comensais da Morte espalham medo pela Grã-Bretanha bruxa.',
    publicSummary: 'Desaparecimentos e ataques: começa a guerra contra Você-Sabe-Quem.',
    window: span(D(1970), D(1972, 12, 31), 'approx-year'), participants: [P('tom-riddle', 'líder')], conditions: alive('tom-riddle'),
    consequences: [cq('war', 'O país vive em guerra.', 'national', [setF('war.first', 'active'), goalTo('goal.voldemort-power', 'active')])],
    source: src('inferred', 1, 4, 5), loreId: 'event.first-wizarding-war', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.order-founded', name: 'Criação da Ordem da Fênix', category: 'institution', period: 'Década de 1970', importance: 'national', visibility: 'secret',
    summary: 'Dumbledore reúne bruxos dispostos a enfrentar Voldemort fora do Ministério.',
    publicSummary: 'Uma sociedade secreta se organiza contra Você-Sabe-Quem.',
    window: span(D(1970), D(1979, 12, 31), 'decade'), participants: [P('albus-dumbledore', 'fundador')], causes: ['hist.first-war'],
    conditions: all(alive('albus-dumbledore'), fact('war.first', 'active')),
    consequences: [cq('order', 'A Ordem passa a existir.', 'national', [setF('order.exists', true)], { visibility: 'secret' })],
    source: src('inferred', 5), loreId: 'org.order-of-the-phoenix', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.diary-entrusted', name: 'O diário é confiado a Lúcio', category: 'artifact', period: 'Década de 1970', importance: 'individual', visibility: 'secret',
    summary: 'Voldemort entrega o diário a Lúcio Malfoy para guardar, sem dizer o que ele é.',
    publicSummary: '', window: span(D(1975), D(1979, 12, 31), 'approx-year'), participants: [P('lucius-malfoy', 'guardião'), P('tom-riddle', 'dono')],
    conditions: all(owner('inst.riddle-diary', 'char.tom-riddle'), alive('tom-riddle'), exists('lucius-malfoy')),
    consequences: [cq('kept', 'O diário fica na Mansão Malfoy.', 'individual', [art('inst.riddle-diary', { owner: 'char.lucius-malfoy', location: 'loc.malfoy-manor' })], { visibility: 'secret' })],
    source: src('inferred', 2, 6), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.regulus-locket', name: 'Régulo troca o medalhão', category: 'artifact', period: '1979', importance: 'individual', visibility: 'secret',
    summary: 'Régulo Black descobre o segredo do medalhão, troca-o por uma cópia e morre na caverna; o elfo Monstro guarda o verdadeiro.',
    publicSummary: 'Régulo Black desaparece.', window: on(1979), participants: [P('regulus-black', 'desertor'), P('kreacher', 'elfo')],
    conditions: all(alive('regulus-black'), intact('inst.slytherin-locket'), alive('kreacher')),
    consequences: [
      cq('death', 'Régulo morre sem que se saiba como.', 'individual', [kill('regulus-black', 'Morto na caverna do medalhão (1979).')]),
      cq('locket', 'O medalhão verdadeiro passa a ser guardado por Monstro.', 'individual', [art('inst.slytherin-locket', { owner: 'char.kreacher', location: 'loc.grimmauld-place' })], { visibility: 'secret' }),
    ],
    source: src('explicit', 7),
  }),
  ev({
    id: 'hist.prophecy', name: 'A profecia', category: 'conflict', period: '1980', importance: 'national', visibility: 'secret',
    summary: 'Uma profecia sobre quem poderia derrotar Voldemort é ouvida em parte por um espião, que a leva ao mestre.',
    publicSummary: '', window: on(1980), locationId: 'loc.hogs-head', participants: [P('sybill-trelawney', 'vidente'), P('albus-dumbledore', 'ouvinte'), P('severus-snape', 'espião')],
    conditions: all(alive('albus-dumbledore'), alive('tom-riddle')),
    consequences: [cq('heard', 'Voldemort fica sabendo de parte da profecia.', 'national', [learn(['tom-riddle'], 'prophecy-partial', 'testimony')], { visibility: 'secret' })],
    source: src('explicit', 5), loreId: 'event.prophecy',
  }),
  ev({
    id: 'hist.potters-killed', name: 'A noite de Godric\'s Hollow', category: 'war', period: '31 de outubro de 1981', importance: 'national', visibility: 'public',
    summary: 'Voldemort mata Tiago e Lílian Potter; a maldição contra Harry ricocheteia e Voldemort perde o corpo.',
    publicSummary: 'Os Potter são mortos; o filho sobrevive e Você-Sabe-Quem desaparece.',
    window: on(1981, 10, 31), locationId: 'loc.godrics-hollow',
    participants: [P('james-potter', 'vítima'), P('lily-potter', 'vítima'), P('harry-potter', 'sobrevivente'), P('tom-riddle', 'atacante')],
    causes: ['hist.prophecy'], conditions: all(alive('james-potter'), alive('lily-potter'), alive('harry-potter'), alive('tom-riddle'), knows('tom-riddle', 'prophecy-partial', 'testimony')),
    consequences: [
      cq('potters', 'Tiago e Lílian Potter morrem.', 'national', [kill('james-potter', 'Morto por Voldemort (1981).'), kill('lily-potter', 'Morta por Voldemort (1981).')]),
      cq('fall', 'Voldemort perde o corpo e some; a guerra acaba.', 'national', [setF('voldemort.state', 'disembodied'), setF('war.first', 'ended'), goalTo('goal.voldemort-return', 'active'), goalTo('goal.voldemort-power', 'dormant')]),
      cq('harry', 'Harry vai morar com os tios trouxas.', 'individual', [person('harry-potter', { location: 'loc.privet-drive' })]),
    ],
    news: { channel: 'prophet', headline: 'Você-Sabe-Quem derrotado; menino sobrevive', text: 'Comemorações em todo o país. Os Potter foram mortos, mas o filho de um ano sobreviveu ao ataque — e quem o atacou desapareceu.' },
    source: src('explicit', 1, 7), loreId: 'event.potters-killed', priority: 10,
  }),
  ev({
    id: 'hist.sirius-arrested', name: 'Prisão de Sirius Black', category: 'legal', period: 'Novembro de 1981', importance: 'national', visibility: 'public',
    summary: 'Pettigrew forja a própria morte e foge como rato; Sirius é preso sem julgamento pelo crime.',
    publicSummary: 'Sirius Black é preso, acusado de trair os Potter e de matar treze pessoas.',
    window: on(1981, 11), participants: [P('sirius-black', 'preso'), P('peter-pettigrew', 'traidor')], causes: ['hist.potters-killed'],
    conditions: all(alive('sirius-black'), alive('peter-pettigrew'), happened('hist.potters-killed')),
    consequences: [
      cq('prison', 'Sirius vai para Azkaban sem julgamento.', 'national', [person('sirius-black', { legal: 'imprisoned', location: 'loc.azkaban' })]),
      cq('rat', 'Pettigrew passa por morto e vive escondido como rato.', 'individual', [person('peter-pettigrew', { legal: 'presumed-dead' }), setF('pettigrew.disguise', 'rat')], { visibility: 'secret' }),
      cq('sirius-knows', 'Sirius sabe quem foi o traidor.', 'individual', [learn(['sirius-black'], 'pettigrew-is-scabbers', 'confirmed'), goalTo('goal.sirius-revenge', 'active')], { visibility: 'secret' }),
    ],
    news: { channel: 'prophet', headline: 'Black em Azkaban: o traidor dos Potter', text: 'O Ministério confirma a prisão de Sirius Black, acusado de entregar os Potter e de matar treze pessoas numa rua cheia de trouxas.' },
    source: src('explicit', 3), loreId: 'event.sirius-arrested',
  }),
  ev({
    id: 'hist.longbottoms', name: 'Tortura dos Longbottom', category: 'war', period: 'Novembro de 1981', importance: 'national', visibility: 'public',
    summary: 'Frank e Alice Longbottom são torturados até perder a razão; os culpados são presos.',
    publicSummary: 'Aurores torturados; Comensais condenados a Azkaban.', window: on(1981, 11),
    participants: [P('frank-longbottom', 'vítima'), P('alice-longbottom', 'vítima'), P('bellatrix-lestrange', 'culpada'), P('barty-crouch-jr', 'culpado')],
    conditions: all(alive('frank-longbottom'), alive('alice-longbottom'), alive('bellatrix-lestrange'), alive('barty-crouch-jr'), happened('hist.potters-killed')),
    consequences: [
      cq('victims', 'Os Longbottom passam a viver no St. Mungus.', 'local', [person('frank-longbottom', { location: 'loc.st-mungos' }), person('alice-longbottom', { location: 'loc.st-mungos' })]),
      cq('prison', 'Bellatrix e Bartô Crouch Jr. vão para Azkaban.', 'national', [person('bellatrix-lestrange', { legal: 'imprisoned', location: 'loc.azkaban' }), person('barty-crouch-jr', { legal: 'imprisoned', location: 'loc.azkaban' })]),
    ],
    source: src('explicit', 4, 5), loreId: 'event.longbottoms-tortured',
  }),
  ev({
    id: 'hist.crouch-jr-smuggled', name: 'Crouch Jr. sai de Azkaban em segredo', category: 'legal', period: 'Década de 1980', importance: 'individual', visibility: 'secret',
    summary: 'O pai troca de lugar com o filho moribundo da mãe; Crouch Jr. vive escondido em casa, sob controle.',
    publicSummary: 'Bartô Crouch Jr. morre em Azkaban (é o que todos pensam).',
    window: span(D(1982), D(1983, 12, 31), 'approx-year'), participants: [P('barty-crouch-jr', 'prisioneiro'), P('barty-crouch-sr', 'pai')],
    conditions: all(alive('barty-crouch-jr'), alive('barty-crouch-sr'), legal('barty-crouch-jr', 'imprisoned')),
    consequences: [cq('hidden', 'Crouch Jr. vive escondido sob a Maldição Imperius do pai.', 'individual', [person('barty-crouch-jr', { legal: 'presumed-dead', location: '' })], { visibility: 'secret' })],
    source: src('explicit', 4), resolution: 'aggregate',
  }),

  /* ---------------- 1991–1992: a Pedra ---------------- */
  ev({
    id: 'hist.quirrell-servant', name: 'Quirrell encontra Voldemort', category: 'goal', period: '1990–1991', importance: 'individual', visibility: 'secret',
    summary: 'Numa viagem, Quirrell encontra o espírito de Voldemort na Albânia e passa a servi-lo.',
    publicSummary: 'O professor Quirrell volta de uma viagem mais nervoso do que nunca.',
    window: span(D(1990, 6), D(1991, 6, 30), 'approx-year'), participants: [P('quirinus-quirrell', 'servo'), P('tom-riddle', 'mestre', false)],
    conditions: all(alive('quirinus-quirrell'), VOLDEMORT_BODILESS, fact('voldemort.servant', 'none')),
    consequences: [cq('servant', 'Voldemort tem um servo e um plano: a Pedra Filosofal.', 'individual', [setF('voldemort.servant', 'quirrell'), goalTo('goal.voldemort-stone', 'active')], { visibility: 'secret' })],
    source: src('explicit', 1), goals: ['goal.voldemort-stone'],
  }),
  ev({
    id: 'hist.stone-moved', name: 'A Pedra é levada para Hogwarts', category: 'artifact', period: '31 de julho de 1991', importance: 'local', visibility: 'secret',
    summary: 'Hagrid retira um pacote do cofre 713 de Gringotes e o leva a Hogwarts, onde fica sob proteções.',
    publicSummary: '', window: on(1991, 7, 31), participants: [P('rubeus-hagrid', 'mensageiro'), P('albus-dumbledore', 'guardião', false)],
    conditions: all(intact('inst.philosophers-stone'), alive('albus-dumbledore'), alive('nicolas-flamel')), priority: 20,
    consequences: [cq('moved', 'A Pedra passa a ser guardada no castelo.', 'local', [art('inst.philosophers-stone', { location: 'loc.hogwarts' })], { visibility: 'secret' })],
    source: src('explicit', 1),
  }),
  ev({
    id: 'hist.gringotts-break-in-1991', name: 'Arrombamento em Gringotes', category: 'investigation', period: '31 de julho de 1991', importance: 'national', visibility: 'public',
    summary: 'Quirrell invade o cofre 713 atrás da Pedra, mas o cofre fora esvaziado horas antes.',
    publicSummary: 'Um cofre de Gringotes é arrombado; nada foi levado, garantem os duendes.',
    window: on(1991, 7, 31), locationId: 'loc.gringotts', participants: [P('quirinus-quirrell', 'invasor')], causes: ['hist.quirrell-servant'],
    conditions: all(alive('quirinus-quirrell'), fact('voldemort.servant', 'quirrell'), intact('inst.philosophers-stone')),
    consequences: [cq('none', 'O invasor sai de mãos vazias.', 'local', [])],
    news: { channel: 'prophet', headline: 'Mistério em Gringotes', text: 'Duendes confirmam a invasão de um cofre de alta segurança, mas dizem que ele já estava vazio. Ninguém foi preso.' },
    source: src('explicit', 1), loreId: 'event.gringotts-break-in-1991',
  }),
  ev({
    id: 'hist.troll-1991', name: 'O trasgo no Dia das Bruxas', category: 'school', period: '31 de outubro de 1991', importance: 'local', visibility: 'public',
    summary: 'Quirrell solta um trasgo no castelo para distrair os professores.',
    publicSummary: 'Um trasgo invade o castelo durante o banquete do Dia das Bruxas.',
    window: on(1991, 10, 31), locationId: 'loc.hogwarts', participants: [P('quirinus-quirrell', 'responsável', false)],
    conditions: all(alive('quirinus-quirrell'), fact('voldemort.servant', 'quirrell'), intact('inst.philosophers-stone')),
    consequences: [cq('scare', 'O banquete termina em correria; ninguém morre.', 'local', [])],
    news: { channel: 'school', headline: 'Trasgo no castelo', text: 'No meio do banquete, um professor entrou correndo avisando que havia um trasgo nas masmorras. Os monitores levaram todos para os dormitórios.' },
    source: src('explicit', 1), loreId: 'event.troll-1991',
  }),
  ev({
    id: 'hist.stone-defended', name: 'A defesa da Pedra', category: 'school', period: 'Junho de 1992', importance: 'local', visibility: 'local',
    summary: 'Quirrell tenta tirar a Pedra do espelho; Harry o enfrenta e Quirrell morre.',
    publicSummary: 'Corre pela escola que o professor Quirrell morreu e que Harry Potter está na ala hospitalar.',
    window: on(1992, 6), locationId: 'loc.hogwarts', participants: [P('quirinus-quirrell', 'invasor'), P('harry-potter', 'defensor')], causes: ['hist.quirrell-servant', 'hist.stone-moved'],
    conditions: all(alive('quirinus-quirrell'), fact('voldemort.servant', 'quirrell'), owner('inst.philosophers-stone', 'char.nicolas-flamel'), alive('harry-potter')),
    consequences: [
      cq('quirrell', 'Quirrell morre e Voldemort fica sem servo.', 'local', [kill('quirinus-quirrell', 'Morto ao tentar roubar a Pedra (1992).'), setF('voldemort.servant', 'none'), goalTo('goal.voldemort-stone', 'abandoned', 'Servo morto.')]),
    ],
    alternatives: [alt({
      id: 'quirrell-flees', label: 'Quirrell falha e foge', summary: 'Sem ninguém para enfrentá-lo, Quirrell não consegue tirar a Pedra do espelho e foge do castelo.', status: 'altered',
      conditions: all(alive('quirinus-quirrell'), fact('voldemort.servant', 'quirrell'), owner('inst.philosophers-stone', 'char.nicolas-flamel')),
      consequences: [cq('fled', 'Quirrell foge do castelo; continua servindo Voldemort.', 'local', [person('quirinus-quirrell', { legal: 'fugitive', location: '' })])],
      news: { channel: 'school', headline: 'Professor some do castelo', text: 'O professor de Defesa não apareceu para as provas. Dizem que deixou a escola às pressas.' },
    })],
    news: { channel: 'school', headline: 'Rumores no fim do ano', text: 'Ninguém sabe ao certo o que houve nas salas proibidas do terceiro andar. Só se sabe que o professor de Defesa morreu e que Harry Potter passou dias na ala hospitalar.' },
    source: src('explicit', 1), loreId: 'event.school-year-1991',
  }),
  ev({
    id: 'hist.stone-destroyed', name: 'A Pedra Filosofal é destruída', category: 'artifact', period: 'Verão de 1992', importance: 'national', visibility: 'local',
    summary: 'Depois da tentativa de roubo, Dumbledore e Flamel decidem destruir a Pedra.',
    publicSummary: 'A Pedra Filosofal de Flamel foi destruída, segundo quem conhece o casal.',
    window: span(D(1992, 6), D(1992, 8, 31), 'month'), participants: [P('nicolas-flamel', 'dono', false), P('albus-dumbledore', 'conselheiro', false)], causes: ['hist.stone-defended'],
    conditions: all(intact('inst.philosophers-stone'), happened('hist.stone-defended'), alive('nicolas-flamel'), alive('albus-dumbledore')),
    consequences: [cq('destroyed', 'A Pedra deixa de existir; o elixir dos Flamel acaba.', 'national', [art('inst.philosophers-stone', { state: 'destroyed', means: 'owner-decision' }), goalTo('goal.voldemort-stone', 'impossible', 'A Pedra foi destruída.')])],
    source: src('explicit', 1),
  }),

  /* ---------------- 1992–1993: a Câmara ---------------- */
  ev({
    id: 'hist.diary-planted', name: 'O diário é plantado', category: 'artifact', period: 'Agosto de 1992', importance: 'local', visibility: 'secret',
    summary: 'Na livraria do Beco Diagonal, Lúcio Malfoy põe o diário de Riddle entre os livros de Gina Weasley.',
    publicSummary: '', window: on(1992, 8), locationId: 'loc.flourish-and-blotts', participants: [P('lucius-malfoy', 'responsável'), P('ginny-weasley', 'alvo')],
    conditions: all(owner('inst.riddle-diary', 'char.lucius-malfoy'), alive('lucius-malfoy'), legal('lucius-malfoy', 'free'), alive('ginny-weasley')),
    consequences: [cq('planted', 'O diário passa a acompanhar Gina.', 'individual', [art('inst.riddle-diary', { owner: 'char.ginny-weasley', location: 'loc.hogwarts' })], { visibility: 'secret' })],
    source: src('explicit', 2),
  }),
  ev({
    id: 'hist.chamber-1992', name: 'A Câmara Secreta é reaberta', category: 'school', period: 'Outubro de 1992 a maio de 1993', importance: 'local', visibility: 'public',
    summary: 'Controlada pelo diário, Gina abre a Câmara; alunos aparecem petrificados.',
    publicSummary: 'Uma mensagem na parede anuncia a reabertura da Câmara Secreta; alunos são petrificados.',
    window: on(1992, 10, 31), end: D(1993, 5, 28), locationId: 'loc.hogwarts', participants: [P('ginny-weasley', 'controlada'), P('tom-riddle', 'memória', false)], causes: ['hist.diary-planted'],
    conditions: all(owner('inst.riddle-diary', 'char.ginny-weasley'), alive('ginny-weasley'), fact('basilisk.alive', true)),
    consequences: [cq('open', 'A escola vive com medo; o basilisco anda pelos canos.', 'local', [setF('chamber.open', true)])],
    news: { channel: 'school', headline: 'A Câmara foi aberta', text: 'Uma frase escrita em vermelho na parede do segundo andar, e a gata do zelador pendurada, imóvel. Nos corredores, ninguém fala de outra coisa.' },
    source: src('explicit', 2), loreId: 'event.chamber-1992',
  }),
  ev({
    id: 'hist.chamber-closed', name: 'O basilisco e o diário são destruídos', category: 'school', period: 'Maio de 1993', importance: 'local', visibility: 'local',
    summary: 'Harry desce à Câmara, mata o basilisco e destrói o diário com uma presa; Gina é salva e Dobby é libertado.',
    publicSummary: 'Os ataques acabam; dizem que Harry Potter salvou Gina Weasley da Câmara Secreta.',
    window: on(1993, 5, 28), locationId: 'loc.chamber-of-secrets', participants: [P('harry-potter', 'herói'), P('ginny-weasley', 'vítima'), P('tom-riddle', 'memória', false)], causes: ['hist.chamber-1992'],
    conditions: all(happened('hist.chamber-1992'), fact('chamber.open', true), alive('harry-potter'), intact('inst.riddle-diary'), fact('basilisk.alive', true)),
    consequences: [
      cq('basilisk', 'O basilisco morre; suas presas guardam veneno capaz de destruir quase tudo.', 'local', [setF('basilisk.alive', false), setF('chamber.open', false)]),
      cq('diary', 'O diário é destruído.', 'individual', [art('inst.riddle-diary', { state: 'destroyed', means: 'basilisk-fang' })], { visibility: 'local' }),
      cq('dobby', 'Dobby fica livre e Lúcio perde o cargo de conselheiro.', 'interpersonal', [setF('dobby.free', true)]),
      cq('theory', 'Dumbledore começa a suspeitar de como Voldemort se protegeu.', 'individual', [learn(['albus-dumbledore'], 'horcrux-theory', 'suspicion'), goalTo('goal.dumbledore-horcruxes', 'active')], { visibility: 'secret' }),
    ],
    source: src('explicit', 2),
  }),
  ev({
    id: 'hist.diary-studied', name: 'Dumbledore destrói o diário apreendido', category: 'artifact', period: '1992–1998', importance: 'individual', visibility: 'secret',
    summary: 'Com o diário nas mãos, Dumbledore o examina, reconhece a magia e o destrói com fogo maldito.',
    publicSummary: '', window: span(D(1992, 1), D(1998, 12, 31), 'year'), participants: [P('albus-dumbledore', 'investigador')],
    conditions: all(owner('inst.riddle-diary', 'char.albus-dumbledore'), alive('albus-dumbledore')),
    consequences: [
      cq('destroyed', 'O diário deixa de existir.', 'individual', [art('inst.riddle-diary', { state: 'destroyed', means: 'fiendfyre' })], { visibility: 'secret' }),
      cq('theory', 'Dumbledore passa a suspeitar de horcruxes.', 'individual', [learn(['albus-dumbledore'], 'horcrux-theory', 'evidence'), goalTo('goal.dumbledore-horcruxes', 'active')], { visibility: 'secret' }),
    ],
    source: src('original'), continuity: 'rpg-original',
  }),

  /* ---------------- 1993–1994: Sirius ---------------- */
  ev({
    id: 'hist.scabbers-investigated', name: 'Investigação do rato', category: 'investigation', period: '1991–1994', importance: 'local', visibility: 'local',
    summary: 'Avisado de uma suspeita, Dumbledore força o rato a revelar a forma humana.',
    publicSummary: 'Professores examinam um animal de estimação suspeito.',
    window: span(D(1991, 9, 1), D(1998, 12, 31), 'day'), participants: [P('albus-dumbledore', 'investigador'), P('peter-pettigrew', 'suspeito')],
    conditions: all(knows('albus-dumbledore', 'pettigrew-is-scabbers', 'suspicion'), alive('albus-dumbledore'), alive('peter-pettigrew'), fact('pettigrew.disguise', 'rat')),
    roll: { chance: 0.7, elseOutcome: 'pettigrew-escapes' },
    consequences: [
      cq('captured', 'Pettigrew é capturado vivo.', 'national', [person('peter-pettigrew', { legal: 'detained', location: 'loc.ministry-of-magic' }), setF('pettigrew.disguise', 'exposed')]),
      cq('evidence', 'O Ministério tem a prova: Pettigrew está vivo.', 'national', [learn(['inst.ministry-of-magic', 'albus-dumbledore'], 'pettigrew-alive', 'evidence'), learn(['inst.ministry-of-magic'], 'sirius-innocent', 'testimony')]),
    ],
    alternatives: [alt({
      id: 'pettigrew-escapes', label: 'O rato foge', summary: 'O animal escapa antes do feitiço e some pelos encanamentos.', status: 'altered', conditions: NONE,
      consequences: [cq('fled', 'Pettigrew foge, sabendo que foi descoberto.', 'local', [setF('pettigrew.disguise', 'fled'), person('peter-pettigrew', { legal: 'fugitive', location: '' }), learn(['albus-dumbledore'], 'pettigrew-alive', 'testimony')])],
    })],
    news: { channel: 'prophet', headline: 'Morto há doze anos é encontrado vivo', text: 'Pedro Pettigrew, dado como morto em 1981, foi encontrado em Hogwarts escondido sob a forma de um rato. O Ministério abriu um inquérito sobre o caso Black.' },
    source: src('original'), continuity: 'rpg-original', priority: 5,
  }),
  ev({
    id: 'hist.pettigrew-flees-early', name: 'Pettigrew foge alarmado', category: 'investigation', period: '1991–1994', importance: 'individual', visibility: 'secret',
    summary: 'Ao ouvir boatos de que alguém desconfia do rato, Pettigrew some antes de ser examinado.',
    publicSummary: 'Um rato de estimação some do dormitório.',
    window: span(D(1991, 9, 1), D(1998, 12, 31), 'day'), participants: [P('peter-pettigrew', 'fugitivo')],
    conditions: all(alive('peter-pettigrew'), fact('pettigrew.disguise', 'rat'), fact('pettigrew.alarmed', true)), priority: 6,
    consequences: [cq('fled', 'Pettigrew foge e passa a procurar o antigo mestre.', 'local', [setF('pettigrew.disguise', 'fled'), person('peter-pettigrew', { legal: 'presumed-dead', location: '' })], { visibility: 'secret' })],
    source: src('original'), continuity: 'rpg-original',
  }),
  ev({
    id: 'hist.sirius-exonerated', name: 'Revisão do caso Black', category: 'legal', period: '1991–1998', importance: 'national', visibility: 'public',
    summary: 'Com Pettigrew vivo sob custódia e o depoimento dele, o Ministério revê a prisão de Sirius.',
    publicSummary: 'O Ministério reconhece que Sirius Black foi preso injustamente.',
    window: span(D(1991, 9, 1), D(1999, 12, 31), 'day'), participants: [P('sirius-black', 'inocentado'), P('peter-pettigrew', 'réu')], causes: ['hist.scabbers-investigated'],
    conditions: all(alive('sirius-black'), legal('sirius-black', 'imprisoned', 'fugitive'), alive('peter-pettigrew'), legal('peter-pettigrew', 'detained', 'imprisoned'), knows('inst.ministry-of-magic', 'pettigrew-alive', 'evidence')),
    consequences: [
      cq('free', 'Sirius é inocentado e libertado.', 'national', [person('sirius-black', { legal: 'exonerated', location: 'loc.grimmauld-place' }), goalTo('goal.sirius-revenge', 'achieved')]),
      cq('pettigrew', 'Pettigrew é condenado a Azkaban.', 'national', [person('peter-pettigrew', { legal: 'imprisoned', location: 'loc.azkaban' })]),
      cq('public', 'A comunidade bruxa sabe da inocência de Sirius.', 'national', [learn(['public'], 'sirius-innocent', 'confirmed')]),
      cq('harry', 'Harry ganha um padrinho livre (a guarda ainda depende de Dumbledore e da proteção da casa dos tios).', 'interpersonal', [learn(['harry-potter'], 'sirius-innocent', 'confirmed')], { when: alive('harry-potter') }),
    ],
    news: { channel: 'prophet', headline: 'Sirius Black inocentado', text: 'Doze anos depois, o Ministério admite o erro: o verdadeiro traidor dos Potter era Pedro Pettigrew. Sirius Black foi libertado e Pettigrew segue para Azkaban.' },
    source: src('original'), continuity: 'rpg-original', priority: 4,
  }),
  ev({
    id: 'hist.sirius-escape', name: 'Sirius Black foge de Azkaban', category: 'legal', period: 'Julho de 1993', importance: 'national', visibility: 'public',
    summary: 'Ao ver o rato de Rony numa foto de jornal, Sirius entende onde Pettigrew está e foge de Azkaban.',
    publicSummary: 'Sirius Black foge de Azkaban — a primeira fuga conhecida da prisão.',
    window: on(1993, 7), locationId: 'loc.azkaban', participants: [P('sirius-black', 'fugitivo')], causes: ['hist.sirius-arrested'],
    conditions: all(alive('sirius-black'), legal('sirius-black', 'imprisoned'), alive('peter-pettigrew'), fact('pettigrew.disguise', 'rat')),
    consequences: [cq('escape', 'Sirius passa a ser procurado em todo o país.', 'national', [person('sirius-black', { legal: 'fugitive', location: '' })])],
    news: { channel: 'prophet', headline: 'Assassino foge de Azkaban', text: 'O Ministério pede cautela: Sirius Black, condenado pela morte de treze pessoas, escapou da prisão. Trouxas foram alertados sobre um "criminoso perigoso".' },
    source: src('explicit', 3), loreId: 'event.sirius-escape',
  }),
  ev({
    id: 'hist.dementors-hogwarts', name: 'Dementadores guardam Hogwarts', category: 'institution', period: 'Setembro de 1993', importance: 'local', visibility: 'public',
    summary: 'Por causa da fuga de Sirius, o Ministério põe dementadores nas entradas da escola.',
    publicSummary: 'Dementadores passam a vigiar as entradas de Hogwarts.',
    window: on(1993, 9, 1), causes: ['hist.sirius-escape'], conditions: all(happened('hist.sirius-escape'), legal('sirius-black', 'fugitive')),
    consequences: [cq('guard', 'A escola convive com dementadores nos portões.', 'local', [setF('dementors.hogwarts', true)])],
    news: { channel: 'school', headline: 'Guardas sombrios', text: 'O diretor avisou no banquete: por ordem do Ministério, dementadores vão vigiar todas as entradas. Ninguém deve tentar passar por eles.' },
    source: src('explicit', 3),
  }),
  ev({
    id: 'hist.pettigrew-revealed', name: 'Pettigrew é desmascarado e foge', category: 'investigation', period: 'Junho de 1994', importance: 'local', visibility: 'secret',
    summary: 'Na Casa dos Gritos, o rato é revelado como Pettigrew; ele foge na confusão e Sirius continua procurado.',
    publicSummary: '', window: on(1994, 6), locationId: 'loc.shrieking-shack',
    participants: [P('peter-pettigrew', 'desmascarado'), P('sirius-black', 'acusador'), P('remus-lupin', 'testemunha'), P('harry-potter', 'testemunha')], causes: ['hist.sirius-escape'],
    conditions: all(alive('peter-pettigrew'), fact('pettigrew.disguise', 'rat'), legal('sirius-black', 'fugitive'), alive('sirius-black'), alive('remus-lupin'), alive('harry-potter')),
    consequences: [
      cq('fled', 'Pettigrew foge; Sirius segue escondido.', 'local', [setF('pettigrew.disguise', 'fled'), person('peter-pettigrew', { legal: 'presumed-dead', location: '' })], { visibility: 'secret' }),
      cq('harry', 'Harry sabe a verdade sobre o padrinho.', 'interpersonal', [learn(['harry-potter'], 'sirius-innocent', 'confirmed'), learn(['harry-potter'], 'pettigrew-alive', 'confirmed')], { visibility: 'secret' }),
    ],
    source: src('explicit', 3), loreId: 'event.pettigrew-revealed',
  }),

  /* ---------------- 1994–1995: o retorno ---------------- */
  ev({
    id: 'hist.wormtail-finds-voldemort', name: 'Rabicho encontra o mestre', category: 'goal', period: '1994', importance: 'individual', visibility: 'secret',
    summary: 'Em fuga, Pettigrew procura Voldemort nas florestas da Albânia e volta a servi-lo.',
    publicSummary: '', window: span(D(1991, 9), D(1999, 12, 31), 'year'), participants: [P('peter-pettigrew', 'servo'), P('tom-riddle', 'mestre', false)],
    conditions: all(alive('peter-pettigrew'), fact('pettigrew.disguise', 'fled'), legal('peter-pettigrew', 'presumed-dead', 'fugitive'), VOLDEMORT_BODILESS, fact('voldemort.servant', 'none')),
    consequences: [cq('servant', 'Voldemort volta a ter um servo.', 'individual', [setF('voldemort.servant', 'wormtail')], { visibility: 'secret' })],
    source: src('explicit', 4),
  }),
  ev({
    id: 'hist.bertha-captured', name: 'Berta Jorkins é capturada', category: 'war', period: 'Verão de 1994', importance: 'local', visibility: 'public',
    summary: 'Rabicho atrai Berta Jorkins; Voldemort arranca dela o que sabe sobre o Torneio e sobre Crouch Jr. e a mata.',
    publicSummary: 'Berta Jorkins, funcionária do Ministério, desaparece na Albânia.',
    window: span(D(1994, 7), D(1999, 12, 31), 'month'), participants: [P('bertha-jorkins', 'vítima'), P('peter-pettigrew', 'captor')], causes: ['hist.wormtail-finds-voldemort'],
    conditions: all(fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew'), alive('bertha-jorkins')),
    consequences: [
      cq('info', 'Voldemort descobre o Torneio e que Crouch Jr. está vivo.', 'individual', [learn(['tom-riddle', 'peter-pettigrew'], 'crouch-jr-alive', 'testimony'), learn(['tom-riddle'], 'triwizard-plan', 'testimony')], { visibility: 'secret' }),
      cq('death', 'Berta Jorkins não volta.', 'local', [kill('bertha-jorkins', 'Desaparecida na Albânia (1994).')], { visibility: 'local' }),
    ],
    news: { channel: 'prophet', headline: 'Funcionária desaparecida', text: 'Berta Jorkins, do Departamento de Jogos e Esportes Mágicos, não voltou das férias. O chefe dela diz que ela "sempre se perde".' },
    source: src('explicit', 4),
  }),
  ev({
    id: 'hist.voldemort-rudimentary', name: 'Um corpo rudimentar', category: 'goal', period: 'Verão de 1994', importance: 'individual', visibility: 'secret',
    summary: 'Com Rabicho, Voldemort ganha um corpo frágil, sustentado pelo veneno de Nagini.',
    publicSummary: '', window: span(D(1994, 7), D(1999, 12, 31), 'month'), participants: [P('tom-riddle', 'beneficiado'), P('peter-pettigrew', 'servo'), P('ind.nagini', 'serpente')],
    causes: ['hist.wormtail-finds-voldemort'], conditions: all(fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew'), fact('voldemort.state', 'disembodied'), alive('ind.nagini')),
    consequences: [cq('body', 'Voldemort tem um corpo frágil.', 'individual', [setF('voldemort.state', 'rudimentary')], { visibility: 'secret' })],
    source: src('explicit', 4),
  }),
  ev({
    id: 'hist.crouch-jr-freed', name: 'Crouch Jr. é libertado', category: 'war', period: 'Verão de 1994', importance: 'local', visibility: 'secret',
    summary: 'Voldemort e Rabicho libertam Crouch Jr. da casa do pai e dominam o pai.',
    publicSummary: '', window: span(D(1994, 8), D(1999, 12, 31), 'month'), participants: [P('barty-crouch-jr', 'libertado'), P('barty-crouch-sr', 'dominado')], causes: ['hist.bertha-captured'],
    conditions: all(knows('tom-riddle', 'crouch-jr-alive', 'testimony'), alive('barty-crouch-jr'), legal('barty-crouch-jr', 'presumed-dead'), fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew')),
    consequences: [cq('free', 'Crouch Jr. volta a servir Voldemort.', 'individual', [person('barty-crouch-jr', { legal: 'fugitive', location: '' })], { visibility: 'secret' })],
    source: src('explicit', 4),
  }),
  ev({
    id: 'hist.moody-impersonated', name: 'O falso Moody', category: 'war', period: 'Setembro de 1994', importance: 'local', visibility: 'secret',
    summary: 'Crouch Jr. prende Olho-Tonto Moody e assume a aparência dele com Poção Polissuco para lecionar em Hogwarts.',
    publicSummary: 'Alastor Moody aceita dar aulas de Defesa em Hogwarts.', window: on(1994, 8, 31),
    participants: [P('barty-crouch-jr', 'impostor'), P('alastor-moody', 'vítima')], causes: ['hist.crouch-jr-freed'],
    conditions: all(alive('barty-crouch-jr'), legal('barty-crouch-jr', 'fugitive'), alive('alastor-moody'), fact('voldemort.servant', 'wormtail'), knows('tom-riddle', 'triwizard-plan', 'testimony')),
    consequences: [cq('impostor', 'Um impostor dá aulas em Hogwarts.', 'local', [setF('crouch-jr.impersonating', true), person('alastor-moody', { location: 'loc.hogwarts', legal: 'captive' })], { visibility: 'secret' })],
    source: src('explicit', 4),
  }),
  ev({
    id: 'hist.world-cup-1994', name: 'Final da Copa Mundial de Quadribol (1994)', category: 'sport', period: 'Agosto de 1994', importance: 'international', visibility: 'public',
    summary: 'A Irlanda vence a Bulgária, embora o apanhador búlgaro pegue o pomo.',
    publicSummary: 'A Irlanda é campeã mundial; Krum pega o pomo, mas a Bulgária perde.', window: on(1994, 8),
    participants: [P('viktor-krum', 'apanhador')], conditions: NONE,
    consequences: [cq('winner', 'Festa irlandesa em todo o acampamento.', 'international', [setF('quidditch.last-winner', 'Irlanda')])],
    news: { channel: 'prophet', headline: 'Irlanda campeã do mundo', text: 'Uma final para a história: Krum agarrou o pomo, mas a Irlanda já tinha pontos de sobra. Mais tarde, mascarados causaram tumulto no acampamento, e uma marca sinistra apareceu no céu.' },
    // Variação natural (modo dinâmico): o placar de uma final é incerto; o resto da noite não muda.
    variance: { chance: 0.15, outcome: 'bulgaria-wins' },
    alternatives: [alt({
      id: 'bulgaria-wins', label: 'A Bulgária vence', summary: 'Krum pega o pomo quando a diferença ainda cabe: a Bulgária é campeã mundial.', status: 'altered',
      conditions: alive('viktor-krum'),
      consequences: [cq('winner', 'Festa búlgara no acampamento.', 'international', [setF('quidditch.last-winner', 'Bulgária')])],
      news: { channel: 'prophet', headline: 'Bulgária campeã do mundo', text: 'Krum decidiu a final com uma captura no último instante. Mais tarde, mascarados causaram tumulto no acampamento, e uma marca sinistra apareceu no céu.' },
    })],
    source: src('explicit', 4), loreId: 'event.quidditch-world-cup-1994',
  }),
  ev({
    id: 'hist.triwizard-tournament', name: 'Torneio Tribruxo', category: 'institution', period: '1994–1995', importance: 'international', visibility: 'public',
    summary: 'Hogwarts recebe Durmstrang e Beauxbatons para o Torneio Tribruxo.',
    publicSummary: 'O Torneio Tribruxo volta depois de séculos, sediado em Hogwarts.',
    window: on(1994, 10, 30), end: D(1995, 6, 24), locationId: 'loc.hogwarts', participants: [P('albus-dumbledore', 'anfitrião')],
    conditions: all(alive('albus-dumbledore'), fact('hogwarts.open', true)),
    consequences: [cq('active', 'Delegações estrangeiras passam o ano no castelo.', 'international', [setF('triwizard.active', true)])],
    news: { channel: 'school', headline: 'Delegações chegam', text: 'Uma carruagem voadora e um navio que emergiu do lago: Beauxbatons e Durmstrang chegaram para o Torneio.' },
    source: src('explicit', 4), loreId: 'event.triwizard-tournament', priority: 30,
  }),
  ev({
    id: 'hist.champions-chosen', name: 'O Cálice escolhe os campeões', category: 'school', period: '31 de outubro de 1994', importance: 'national', visibility: 'public',
    summary: 'O Cálice escolhe Krum, Fleur e Cedrico — e um quarto nome, posto ali por um impostor: Harry.',
    publicSummary: 'Os campeões são escolhidos pelo Cálice de Fogo.',
    window: on(1994, 10, 31), locationId: 'loc.great-hall', participants: [P('cedric-diggory', 'campeão'), P('viktor-krum', 'campeão'), P('fleur-delacour', 'campeã')], causes: ['hist.triwizard-tournament'],
    conditions: all(happened('hist.triwizard-tournament'), alive('cedric-diggory')),
    consequences: [
      cq('cedric', 'Cedrico é o campeão de Hogwarts.', 'local', [setF('triwizard.cedric-champion', true)]),
      cq('harry', 'Harry é escolhido como quarto campeão, contra as regras.', 'national', [setF('triwizard.harry-champion', true)], { when: all(fact('crouch-jr.impersonating', true), alive('harry-potter')) }),
    ],
    news: { channel: 'school', headline: 'Os campeões', text: 'O Cálice falou: Krum por Durmstrang, Fleur por Beauxbatons e Cedrico Diggory por Hogwarts. E então, para espanto de todos, saiu mais um pedaço de pergaminho.' },
    source: src('explicit', 4), priority: 25,
  }),
  ev({
    id: 'hist.third-task', name: 'A terceira tarefa', category: 'school', period: '24 de junho de 1995', importance: 'national', visibility: 'public',
    summary: 'No labirinto, Harry e Cedrico pegam juntos a taça — que era uma chave de portal para o cemitério de Little Hangleton.',
    publicSummary: 'A terceira tarefa do Torneio termina em tragédia.',
    window: on(1995, 6, 24), locationId: 'loc.quidditch-pitch', participants: [P('harry-potter', 'campeão'), P('cedric-diggory', 'campeão')], causes: ['hist.champions-chosen', 'hist.moody-impersonated'],
    conditions: all(happened('hist.triwizard-tournament'), fact('crouch-jr.impersonating', true), fact('triwizard.harry-champion', true), alive('harry-potter'), fact('voldemort.state', 'rudimentary')),
    consequences: [
      cq('harry', 'Harry é levado ao cemitério.', 'individual', [setF('graveyard.harry', true)], { visibility: 'secret' }),
      cq('cedric', 'Cedrico vai junto.', 'individual', [setF('graveyard.cedric', true)], { visibility: 'secret', when: all(alive('cedric-diggory'), fact('triwizard.cedric-champion', true), fact('cedric.wary', false)) }),
    ],
    alternatives: [alt({
      id: 'normal-finish', label: 'O torneio termina sem armadilha', summary: 'Sem impostor no castelo, a taça é só uma taça: o primeiro campeão a alcançá-la vence.', status: 'altered',
      conditions: happened('hist.triwizard-tournament'),
      consequences: [cq('winner', 'Um campeão ergue a taça diante das arquibancadas.', 'national', [setF('triwizard.winner', 'hogwarts')], { when: fact('triwizard.cedric-champion', true) })],
      news: { channel: 'school', headline: 'Vitória de Hogwarts', text: 'O campeão de Hogwarts saiu do labirinto com a taça nas mãos, sob aplausos que se ouviam do outro lado do lago.' },
    })],
    source: src('explicit', 4), loreId: 'event.triwizard-tournament', priority: 20,
  }),
  ev({
    id: 'hist.cedric-death', name: 'Morte de Cedrico Diggory', category: 'death', period: '24 de junho de 1995', importance: 'national', visibility: 'public',
    summary: 'No cemitério, Rabicho mata Cedrico por ordem de Voldemort.',
    publicSummary: 'Cedrico Diggory morre durante a terceira tarefa.',
    window: on(1995, 6, 24), locationId: 'loc.little-hangleton-graveyard', participants: [P('cedric-diggory', 'vítima'), P('peter-pettigrew', 'assassino')], causes: ['hist.third-task'],
    conditions: all(fact('graveyard.cedric', true), alive('cedric-diggory'), fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew')),
    consequences: [cq('death', 'Cedrico morre.', 'national', [kill('cedric-diggory', 'Morto no cemitério de Little Hangleton (1995).')])],
    news: { channel: 'prophet', headline: 'Tragédia no Torneio', text: 'Um campeão de Hogwarts morreu durante a última tarefa. As circunstâncias, diz o Ministério, "ainda estão sendo esclarecidas".' },
    source: src('explicit', 4), priority: 15,
  }),
  ev({
    id: 'hist.voldemort-return', name: 'O retorno de Voldemort', category: 'war', period: '24 de junho de 1995', importance: 'national', visibility: 'secret',
    summary: 'Com o osso do pai, a carne do servo e o sangue do inimigo, Voldemort recupera o corpo.',
    publicSummary: 'Harry Potter afirma que Você-Sabe-Quem voltou; o Ministério nega.',
    window: span(D(1995, 6, 24), D(1997, 12, 31), 'day'), locationId: 'loc.little-hangleton-graveyard',
    participants: [P('tom-riddle', 'renascido'), P('peter-pettigrew', 'servo'), P('harry-potter', 'prisioneiro')], causes: ['hist.voldemort-rudimentary', 'hist.third-task'],
    conditions: all(fact('voldemort.state', 'rudimentary'), fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew'), fact('graveyard.harry', true), alive('harry-potter')),
    alternatives: [alt({
      id: 'other-enemy', label: 'Outro sangue inimigo', summary: 'Sem Harry, Voldemort usa o sangue de outro inimigo capturado.', status: 'altered',
      conditions: all(fact('voldemort.state', 'rudimentary'), fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew'), fact('voldemort.enemy-captive', true)),
      consequences: [cq('body', 'Voldemort recupera o corpo, sem a proteção ligada a Harry.', 'national', [setF('voldemort.state', 'embodied'), setF('war.second', 'active'), goalTo('goal.voldemort-return', 'achieved'), goalTo('goal.voldemort-power', 'active')], { visibility: 'secret' })],
    })],
    consequences: [
      cq('body', 'Voldemort recupera um corpo.', 'national', [setF('voldemort.state', 'embodied'), setF('war.second', 'active'), goalTo('goal.voldemort-return', 'achieved'), goalTo('goal.voldemort-power', 'active')], { visibility: 'secret' }),
      cq('witness', 'Harry escapa e conta o que viu; poucos acreditam.', 'national', [learn(['harry-potter', 'albus-dumbledore'], 'voldemort-returned', 'confirmed'), learn(['public'], 'voldemort-returned', 'contested')], { when: alive('harry-potter') }),
    ],
    news: { channel: 'prophet', headline: 'Menino-que-sobreviveu ou menino-que-mente?', text: 'O Ministro garante que não há motivo para pânico. As afirmações do garoto Potter, diz uma fonte, "são de quem passou por um trauma e gosta de atenção".' },
    source: src('explicit', 4), loreId: 'event.voldemort-returns', priority: 10,
  }),
  ev({
    id: 'hist.impostor-exposed', name: 'O impostor é desmascarado', category: 'investigation', period: '1994–1995', importance: 'national', visibility: 'public',
    summary: 'Dumbledore descobre que o professor Moody é Crouch Jr. disfarçado.',
    publicSummary: 'Bartô Crouch Jr., dado como morto, é encontrado vivo em Hogwarts.',
    window: span(D(1994, 9, 1), D(1995, 6, 24), 'day'), participants: [P('barty-crouch-jr', 'impostor'), P('albus-dumbledore', 'investigador')],
    conditions: all(fact('crouch-jr.impersonating', true), alive('barty-crouch-jr'), alive('albus-dumbledore'), any(knows('albus-dumbledore', 'moody-impostor', 'suspicion'), fact('graveyard.harry', true))),
    consequences: [
      cq('caught', 'Crouch Jr. é preso; o verdadeiro Moody é libertado.', 'national', [setF('crouch-jr.impersonating', false), person('barty-crouch-jr', { legal: 'detained', location: 'loc.hogwarts' }), person('alastor-moody', { legal: 'free' })]),
    ],
    news: { channel: 'prophet', headline: 'Comensal escondido em Hogwarts', text: 'O professor de Defesa era, na verdade, um Comensal da Morte foragido. O caso deixa o Ministério sob pressão.' },
    source: src('explicit', 4), priority: 5,
  }),

  /* ---------------- 1995–1997: a guerra volta ---------------- */
  ev({
    id: 'hist.azkaban-breakout-1996', name: 'Fuga em massa de Azkaban', category: 'war', period: 'Janeiro de 1996', importance: 'national', visibility: 'public',
    summary: 'Com os dementadores do lado dele, Voldemort liberta seus Comensais presos.',
    publicSummary: 'Dez prisioneiros de segurança máxima fogem de Azkaban.', window: on(1996, 1),
    participants: [P('bellatrix-lestrange', 'fugitiva')], causes: ['hist.voldemort-return'],
    conditions: all(fact('voldemort.state', 'embodied'), alive('tom-riddle'), legal('bellatrix-lestrange', 'imprisoned')),
    consequences: [cq('free', 'Bellatrix e outros Comensais voltam às ruas.', 'national', [person('bellatrix-lestrange', { legal: 'fugitive', location: '' })])],
    news: { channel: 'prophet', headline: 'Fuga em massa', text: 'O Ministério culpa Sirius Black pela fuga de dez Comensais da Morte. Os dementadores, garante o Ministro, continuam sob controle.' },
    source: src('explicit', 5),
  }),
  ev({
    id: 'hist.ministry-battle', name: 'Batalha no Departamento de Mistérios', category: 'war', period: 'Junho de 1996', importance: 'national', visibility: 'public',
    summary: 'Atraídos por uma visão falsa, estudantes enfrentam Comensais no Ministério; Voldemort é visto por todos.',
    publicSummary: 'O Ministério admite: Você-Sabe-Quem voltou.', window: on(1996, 6),
    locationId: 'loc.department-of-mysteries', participants: [P('harry-potter', 'estudante'), P('lucius-malfoy', 'Comensal'), P('tom-riddle', 'atacante')], causes: ['hist.voldemort-return'],
    conditions: all(fact('voldemort.state', 'embodied'), alive('tom-riddle'), alive('harry-potter'), alive('lucius-malfoy')),
    consequences: [
      cq('public', 'O retorno de Voldemort passa a ser oficial.', 'national', [setF('voldemort.public', true), learn(['public'], 'voldemort-returned', 'confirmed')]),
      cq('lucius', 'Lúcio Malfoy é preso.', 'national', [person('lucius-malfoy', { legal: 'imprisoned', location: 'loc.azkaban' })]),
      cq('minister', 'Fudge cai; Scrimgeour assume.', 'institutional', [setF('ministry.minister', 'scrimgeour')]),
    ],
    news: { channel: 'prophet', headline: 'Ele voltou', text: 'O Ministro confirmou, diante de testemunhas do próprio Ministério: Aquele-Que-Não-Deve-Ser-Nomeado está de volta. O Profeta pede desculpas a Harry Potter.' },
    source: src('explicit', 5), loreId: 'event.department-of-mysteries', priority: 10,
  }),
  ev({
    id: 'hist.sirius-death', name: 'Morte de Sirius Black', category: 'death', period: 'Junho de 1996', importance: 'interpersonal', visibility: 'local',
    summary: 'Durante a batalha, Bellatrix atinge Sirius, que cai através do véu.',
    publicSummary: 'Sirius Black morre no Ministério.', window: on(1996, 6),
    locationId: 'loc.department-of-mysteries', participants: [P('sirius-black', 'vítima'), P('bellatrix-lestrange', 'atacante')], causes: ['hist.ministry-battle'],
    conditions: all(happened('hist.ministry-battle'), alive('sirius-black'), alive('bellatrix-lestrange'), legal('bellatrix-lestrange', 'fugitive', 'free')),
    consequences: [cq('death', 'Sirius morre.', 'interpersonal', [kill('sirius-black', 'Morto no Departamento de Mistérios (1996).')])],
    source: src('explicit', 5), priority: 5,
  }),
  ev({
    id: 'hist.ring-curse', name: 'O anel amaldiçoado', category: 'artifact', period: 'Verão de 1996', importance: 'individual', visibility: 'secret',
    summary: 'Dumbledore encontra o anel dos Gaunt, cede à tentação de usá-lo e é amaldiçoado ao destruí-lo.',
    publicSummary: 'O diretor aparece com a mão enegrecida e não explica por quê.',
    window: span(D(1996, 6, 1), D(1996, 8, 31), 'month'), participants: [P('albus-dumbledore', 'caçador')],
    conditions: all(intact('inst.gaunt-ring'), alive('albus-dumbledore'), knows('albus-dumbledore', 'horcrux-theory', 'suspicion')),
    blockers: fact('dumbledore.warned-ring', true),
    alternatives: [alt({
      id: 'safe-destruction', label: 'Destruído sem maldição', summary: 'Avisado, Dumbledore destrói o anel com a espada sem tocá-lo.', status: 'altered',
      conditions: all(intact('inst.gaunt-ring'), alive('albus-dumbledore'), fact('dumbledore.warned-ring', true)),
      consequences: [
        cq('ring', 'O anel é destruído e Dumbledore sai ileso.', 'individual', [art('inst.gaunt-ring', { state: 'destroyed', means: 'sword-imbued', owner: 'char.albus-dumbledore' })], { visibility: 'secret' }),
        cq('proof', 'Dumbledore tem a prova e ensina Harry a procurar as outras.', 'interpersonal', [learn(['albus-dumbledore', 'harry-potter'], 'horcrux-theory', 'evidence')], { visibility: 'secret' }),
      ],
    })],
    consequences: [
      cq('ring', 'O anel é destruído.', 'individual', [art('inst.gaunt-ring', { state: 'destroyed', means: 'sword-imbued', owner: 'char.albus-dumbledore' })], { visibility: 'secret' }),
      cq('curse', 'Dumbledore tem pouco tempo de vida.', 'individual', [setF('dumbledore.cursed', true)], { visibility: 'secret' }),
      cq('proof', 'Dumbledore tem a prova e ensina Harry a procurar as outras.', 'interpersonal', [learn(['albus-dumbledore', 'harry-potter'], 'horcrux-theory', 'evidence')], { visibility: 'secret' }),
    ],
    source: src('explicit', 6, 7),
  }),
  ev({
    id: 'hist.draco-task', name: 'A missão de Draco', category: 'war', period: 'Verão de 1996', importance: 'local', visibility: 'secret',
    summary: 'Para punir Lúcio, Voldemort encarrega Draco de matar Dumbledore; Snape faz um Voto Perpétuo com Narcisa.',
    publicSummary: '', window: on(1996, 7), participants: [P('draco-malfoy', 'encarregado'), P('severus-snape', 'protetor'), P('narcissa-malfoy', 'mãe')], causes: ['hist.ministry-battle'],
    conditions: all(fact('voldemort.state', 'embodied'), legal('lucius-malfoy', 'imprisoned'), alive('draco-malfoy'), alive('severus-snape'), alive('narcissa-malfoy')),
    consequences: [cq('task', 'Draco recebe uma missão impossível; Snape jura ajudá-lo.', 'local', [setF('draco.task', true), setF('snape.vow', true)], { visibility: 'secret' })],
    source: src('explicit', 6),
  }),
  ev({
    id: 'hist.dumbledore-death', name: 'A morte de Dumbledore', category: 'death', period: 'Junho de 1997', importance: 'national', visibility: 'public',
    summary: 'Na Torre de Astronomia, como combinado com o próprio Dumbledore, Snape o mata.',
    publicSummary: 'Alvo Dumbledore morre em Hogwarts.', window: on(1997, 6, 30), locationId: 'loc.astronomy-tower',
    participants: [P('albus-dumbledore', 'vítima'), P('severus-snape', 'executor'), P('draco-malfoy', 'encarregado')], causes: ['hist.ring-curse', 'hist.draco-task'],
    conditions: all(alive('albus-dumbledore'), fact('dumbledore.cursed', true), fact('draco.task', true), alive('severus-snape'), fact('snape.vow', true)),
    consequences: [
      cq('death', 'Dumbledore morre; Snape foge com os Comensais.', 'national', [kill('albus-dumbledore', 'Morto na Torre de Astronomia (1997).'), person('severus-snape', { legal: 'fugitive' })]),
      cq('wand', 'A lealdade da varinha de sabugueiro passa a Draco, sem que ninguém saiba.', 'individual', [art('inst.elder-wand', { owner: 'char.draco-malfoy' })], { visibility: 'secret' }),
    ],
    news: { channel: 'prophet', headline: 'Morre Alvo Dumbledore', text: 'O maior bruxo de seu tempo morreu em Hogwarts. Severo Snape é procurado. A escola pode não reabrir.' },
    source: src('explicit', 6), priority: 10,
  }),
  ev({
    id: 'hist.ministry-falls', name: 'Queda do Ministério', category: 'war', period: '1º de agosto de 1997', importance: 'national', visibility: 'public',
    summary: 'Os Comensais tomam o Ministério; Scrimgeour morre e um ministro sob controle assume.',
    publicSummary: 'O Ministro Scrimgeour "renuncia"; Pio Thicknesse assume.', window: on(1997, 8, 1),
    participants: [P('rufus-scrimgeour', 'vítima'), P('tom-riddle', 'mandante', false)], causes: ['hist.dumbledore-death'],
    conditions: all(fact('voldemort.state', 'embodied'), alive('tom-riddle'), dead('albus-dumbledore'), fact('ministry.minister', 'scrimgeour'), alive('rufus-scrimgeour')),
    consequences: [
      cq('control', 'O Ministério passa a obedecer a Voldemort.', 'national', [setF('ministry.control', 'death-eaters'), setF('ministry.minister', 'thicknesse'), kill('rufus-scrimgeour', 'Morto na tomada do Ministério (1997).')]),
    ],
    news: { channel: 'prophet', headline: 'Novo Ministro', text: 'Pio Thicknesse assume o Ministério depois da renúncia de Rufo Scrimgeour. Uma comissão vai registrar todos os "nascidos trouxas".' },
    source: src('explicit', 7), priority: 10,
  }),
  ev({
    id: 'hist.locket-destroyed', name: 'O medalhão é destruído', category: 'artifact', period: 'Dezembro de 1997', importance: 'individual', visibility: 'secret',
    summary: 'Rony destrói o medalhão com a espada de Gryffindor.',
    publicSummary: '', window: on(1997, 12), participants: [P('ron-weasley', 'destruidor'), P('harry-potter', 'companheiro')], causes: ['hist.ministry-falls'],
    conditions: all(intact('inst.slytherin-locket'), alive('ron-weasley'), alive('harry-potter'), happened('hist.ministry-falls'), fact('basilisk.alive', false), knows('harry-potter', 'horcrux-theory', 'evidence')),
    consequences: [cq('locket', 'O medalhão deixa de existir.', 'individual', [art('inst.slytherin-locket', { state: 'destroyed', means: 'sword-imbued' })], { visibility: 'secret' })],
    source: src('explicit', 7),
  }),
  ev({
    id: 'hist.dobby-death', name: 'Morte de Dobby', category: 'death', period: 'Março de 1998', importance: 'interpersonal', visibility: 'local',
    summary: 'Dobby resgata prisioneiros da Mansão Malfoy e é atingido pela faca de Bellatrix.',
    publicSummary: 'Um elfo livre morre num resgate.', window: on(1998, 3), locationId: 'loc.shell-cottage',
    participants: [P('dobby', 'vítima'), P('bellatrix-lestrange', 'atacante')], causes: ['hist.ministry-falls'],
    conditions: all(alive('dobby'), fact('dobby.free', true), alive('bellatrix-lestrange'), happened('hist.ministry-falls'), alive('harry-potter')),
    consequences: [cq('death', 'Dobby morre livre.', 'interpersonal', [kill('dobby', 'Morto num resgate na Mansão Malfoy (1998).')])],
    source: src('explicit', 7),
  }),
  ev({
    id: 'hist.cup-destroyed', name: 'A taça é destruída', category: 'artifact', period: 'Maio de 1998', importance: 'individual', visibility: 'secret',
    summary: 'Depois do assalto a Gringotes, Hermione destrói a taça com uma presa de basilisco.',
    publicSummary: 'Gringotes é assaltado; os ladrões fogem num dragão.', window: on(1998, 5, 2),
    participants: [P('hermione-granger', 'destruidora')], causes: ['hist.ministry-falls'],
    conditions: all(intact('inst.hufflepuff-cup'), alive('hermione-granger'), alive('harry-potter'), happened('hist.ministry-falls'), fact('basilisk.alive', false), knows('harry-potter', 'horcrux-theory', 'evidence')),
    consequences: [cq('cup', 'A taça deixa de existir.', 'individual', [art('inst.hufflepuff-cup', { state: 'destroyed', means: 'basilisk-fang' })], { visibility: 'secret' })],
    source: src('explicit', 7), priority: 30,
  }),
  ev({
    id: 'hist.battle-of-hogwarts', name: 'Batalha de Hogwarts', category: 'war', period: '2 de maio de 1998', importance: 'national', visibility: 'public',
    summary: 'Voldemort ataca o castelo; professores, alunos e a Ordem defendem Hogwarts.',
    publicSummary: 'Hogwarts é atacada; a comunidade bruxa se levanta.', window: span(D(1998, 5, 2), D(1999, 12, 31), 'day'),
    locationId: 'loc.hogwarts', participants: [P('harry-potter', 'defensor'), P('tom-riddle', 'atacante'), P('minerva-mcgonagall', 'defensora')], causes: ['hist.ministry-falls'],
    conditions: all(fact('voldemort.state', 'embodied'), alive('tom-riddle'), fact('ministry.control', 'death-eaters'), alive('harry-potter'), fact('hogwarts.open', true)),
    consequences: [cq('battle', 'O castelo é parcialmente destruído.', 'national', [setF('war.second', 'battle')])],
    news: { channel: 'prophet', headline: 'Batalha em Hogwarts', text: 'Notícias confusas chegam da Escócia: o castelo foi atacado durante a noite e dezenas de defensores lutaram até o amanhecer.' },
    source: src('explicit', 7), loreId: 'event.battle-of-hogwarts', priority: 25,
  }),
  ev({
    id: 'hist.diadem-destroyed', name: 'O diadema é destruído', category: 'artifact', period: '2 de maio de 1998', importance: 'individual', visibility: 'secret',
    summary: 'Na Sala Precisa, o fogo maldito de Crabbe destrói o diadema (e o próprio Crabbe).',
    publicSummary: '', window: on(1998, 5, 2), participants: [P('vincent-crabbe', 'responsável'), P('harry-potter', 'caçador')], causes: ['hist.battle-of-hogwarts'],
    conditions: all(happened('hist.battle-of-hogwarts'), intact('inst.ravenclaw-diadem'), alive('vincent-crabbe'), alive('harry-potter')),
    consequences: [
      cq('diadem', 'O diadema é destruído.', 'individual', [art('inst.ravenclaw-diadem', { state: 'destroyed', means: 'fiendfyre' })], { visibility: 'secret' }),
      cq('crabbe', 'Crabbe morre no próprio fogo.', 'individual', [kill('vincent-crabbe', 'Morto pelo fogo maldito na Sala Precisa (1998).')], { visibility: 'local' }),
    ],
    source: src('explicit', 7), priority: 20,
  }),
  ev({
    id: 'hist.fred-death', name: 'Morte de Fred Weasley', category: 'death', period: '2 de maio de 1998', importance: 'interpersonal', visibility: 'local',
    summary: 'Uma explosão derruba uma parede sobre Fred durante a batalha.',
    publicSummary: 'Fred Weasley morre na Batalha de Hogwarts.', window: on(1998, 5, 2), participants: [P('fred-weasley', 'vítima')], causes: ['hist.battle-of-hogwarts'],
    conditions: all(happened('hist.battle-of-hogwarts'), alive('fred-weasley')),
    consequences: [cq('death', 'Fred morre.', 'interpersonal', [kill('fred-weasley', 'Morto na Batalha de Hogwarts (1998).')])],
    source: src('explicit', 7), priority: 15,
  }),
  ev({
    id: 'hist.lupin-tonks-death', name: 'Mortes de Lupin e Tonks', category: 'death', period: '2 de maio de 1998', importance: 'interpersonal', visibility: 'local',
    summary: 'Remo Lupin e Ninfadora Tonks morrem lutando; o filho recém-nascido fica com a avó.',
    publicSummary: 'Remo Lupin e Ninfadora Tonks morrem na batalha.', window: on(1998, 5, 2),
    participants: [P('remus-lupin', 'vítima'), P('nymphadora-tonks', 'vítima')], causes: ['hist.battle-of-hogwarts'],
    conditions: all(happened('hist.battle-of-hogwarts'), alive('remus-lupin'), alive('nymphadora-tonks')),
    consequences: [cq('death', 'Lupin e Tonks morrem.', 'interpersonal', [kill('remus-lupin', 'Morto na Batalha de Hogwarts (1998).'), kill('nymphadora-tonks', 'Morta na Batalha de Hogwarts (1998).')])],
    source: src('explicit', 7), priority: 15,
  }),
  ev({
    id: 'hist.snape-death', name: 'Morte de Severo Snape', category: 'death', period: '2 de maio de 1998', importance: 'local', visibility: 'local',
    summary: 'Acreditando que Snape domina a varinha de sabugueiro, Voldemort manda Nagini matá-lo.',
    publicSummary: 'Severo Snape morre na Casa dos Gritos.', window: on(1998, 5, 2), locationId: 'loc.shrieking-shack',
    participants: [P('severus-snape', 'vítima'), P('ind.nagini', 'serpente'), P('tom-riddle', 'mandante')], causes: ['hist.battle-of-hogwarts'],
    conditions: all(happened('hist.battle-of-hogwarts'), alive('severus-snape'), alive('ind.nagini'), alive('tom-riddle'), fact('voldemort.state', 'embodied')),
    consequences: [cq('death', 'Snape morre.', 'local', [kill('severus-snape', 'Morto por Nagini na Casa dos Gritos (1998).')])],
    source: src('explicit', 7), priority: 14,
  }),
  ev({
    id: 'hist.nagini-killed', name: 'Neville mata Nagini', category: 'war', period: '2 de maio de 1998', importance: 'local', visibility: 'local',
    summary: 'Neville tira a espada de Gryffindor do Chapéu Seletor e corta a cabeça de Nagini.',
    publicSummary: 'Neville Longbottom mata a cobra de Você-Sabe-Quem diante de todos.', window: on(1998, 5, 2),
    participants: [P('neville-longbottom', 'herói'), P('ind.nagini', 'serpente')], causes: ['hist.battle-of-hogwarts'],
    conditions: all(happened('hist.battle-of-hogwarts'), alive('neville-longbottom'), alive('ind.nagini')),
    consequences: [cq('nagini', 'Nagini morre.', 'local', [{ e: 'person', who: 'ind.nagini', alive: false, cause: 'Morta por Neville com a espada de Gryffindor (1998).' }])],
    source: src('explicit', 7), priority: 10,
  }),
  ev({
    id: 'hist.voldemort-defeated', name: 'A queda final de Voldemort', category: 'war', period: '2 de maio de 1998', importance: 'national', visibility: 'public',
    summary: 'Sem nenhuma horcrux restante, Voldemort é morto pelo próprio feitiço ricocheteado na varinha que não o obedece.',
    publicSummary: 'Você-Sabe-Quem está morto. A guerra acabou.', window: span(D(1998, 5, 2), D(1999, 12, 31), 'day'),
    locationId: 'loc.great-hall', participants: [P('harry-potter', 'adversário'), P('tom-riddle', 'derrotado')], causes: ['hist.battle-of-hogwarts', 'hist.nagini-killed'],
    conditions: all(happened('hist.battle-of-hogwarts'), alive('tom-riddle'), fact('voldemort.state', 'embodied'), alive('harry-potter'), HORCRUXES_GONE),
    consequences: [
      cq('end', 'Voldemort morre; a guerra termina.', 'national', [kill('tom-riddle', 'Morto pelo próprio feitiço (1998).'), setF('voldemort.state', 'destroyed'), setF('war.second', 'ended'), goalTo('goal.voldemort-power', 'impossible', 'Voldemort morreu.'), goalTo('goal.voldemort-return', 'impossible', 'Voldemort morreu.')]),
    ],
    news: { channel: 'prophet', headline: 'É o fim de Você-Sabe-Quem', text: 'Ao amanhecer, no Salão Principal, Harry Potter enfrentou o Lorde das Trevas diante de centenas de testemunhas. Pela primeira vez em anos, o país inteiro dorme sem medo.' },
    source: src('explicit', 7), priority: 5,
  }),
  ev({
    id: 'hist.kingsley-minister', name: 'Kingsley assume o Ministério', category: 'institution', period: 'Maio de 1998', importance: 'national', visibility: 'public',
    summary: 'Kingsley Shacklebolt é nomeado Ministro interino e começa a desfazer o regime anterior.',
    publicSummary: 'Kingsley Shacklebolt é o novo Ministro da Magia.', window: span(D(1998, 5, 3), D(2000, 12, 31), 'month'),
    participants: [P('kingsley-shacklebolt', 'ministro')], causes: ['hist.voldemort-defeated'],
    conditions: all(happened('hist.voldemort-defeated'), alive('kingsley-shacklebolt')),
    consequences: [cq('ministry', 'O Ministério volta a ser legítimo.', 'national', [setF('ministry.control', 'legitimate'), setF('ministry.minister', 'shacklebolt')])],
    news: { channel: 'prophet', headline: 'Shacklebolt é Ministro', text: 'O novo Ministro promete libertar os presos injustamente e reabrir o Ministério a todos, de qualquer origem.' },
    source: src('explicit', 7),
  }),
  ev({
    id: 'hist.hogwarts-rebuilt', name: 'Reconstrução de Hogwarts', category: 'institution', period: '1998–1999', importance: 'local', visibility: 'public',
    summary: 'O castelo é reconstruído durante o verão e reabre para os alunos.',
    publicSummary: 'Hogwarts reabre depois de reconstruída.', window: on(1998, 9, 1), causes: ['hist.battle-of-hogwarts'],
    conditions: happened('hist.battle-of-hogwarts'),
    consequences: [cq('rebuilt', 'Hogwarts volta a receber alunos.', 'local', [setF('hogwarts.rebuilt', true)])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),

  /* ---------------- Gerações seguintes (contrato da etapa 18: nascimentos condicionais) ---------------- */
  ev({
    id: 'hist.remus-tonks-married', name: 'Casamento de Lupin e Tonks', category: 'generation', period: 'Verão de 1997', importance: 'interpersonal', visibility: 'local',
    summary: 'Lupin e Tonks se casam em segredo.', publicSummary: 'Remo Lupin e Ninfadora Tonks se casam.', window: on(1997, 7),
    participants: [P('remus-lupin', 'noivo'), P('nymphadora-tonks', 'noiva')], conditions: all(alive('remus-lupin'), alive('nymphadora-tonks')),
    consequences: [cq('married', 'Lupin e Tonks estão casados.', 'interpersonal', [setF('remus.married-tonks', true)])],
    source: src('explicit', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.teddy-born', name: 'Nascimento de Teddy Lupin', category: 'generation', period: 'Abril de 1998', importance: 'individual', visibility: 'local',
    summary: 'Nasce Teddy, filho de Remo e Ninfadora.', publicSummary: 'Nasce Teddy Lupin.', window: on(1998, 4),
    participants: [P('remus-lupin', 'pai'), P('nymphadora-tonks', 'mãe')], conditions: all(fact('remus.married-tonks', true), alive('nymphadora-tonks')),
    consequences: [cq('born', 'Teddy Lupin passa a existir.', 'individual', [setF('born:char.teddy-lupin', true)])],
    source: src('explicit', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.harry-ginny-married', name: 'Casamento de Harry e Gina', category: 'generation', period: 'Anos 2000', importance: 'interpersonal', visibility: 'public',
    summary: 'Harry e Gina se casam alguns anos depois da guerra.', publicSummary: 'Harry Potter e Gina Weasley se casam.',
    window: span(D(2000), D(2004, 12, 31), 'approx-year'), participants: [P('harry-potter', 'noivo'), P('ginny-weasley', 'noiva')],
    conditions: all(alive('harry-potter'), alive('ginny-weasley'), factIn('war.second', 'ended', 'none')),
    consequences: [cq('married', 'Harry e Gina estão casados.', 'interpersonal', [setF('harry.married-ginny', true)])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.birth-james-sirius', name: 'Nascimento de Tiago Sirius Potter', category: 'generation', period: 'Anos 2000', importance: 'individual', visibility: 'public',
    summary: 'Nasce o primeiro filho de Harry e Gina.', publicSummary: 'Nasce Tiago Sirius Potter.', window: span(D(2003), D(2005, 12, 31), 'approx-year'),
    participants: [P('harry-potter', 'pai', false), P('ginny-weasley', 'mãe')], conditions: all(fact('harry.married-ginny', true), alive('ginny-weasley'), alive('harry-potter')),
    consequences: [cq('born', 'Tiago Sirius passa a existir.', 'individual', [setF('born:char.james-sirius-potter', true)])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.birth-albus-severus', name: 'Nascimento de Alvo Severo Potter', category: 'generation', period: 'Anos 2000', importance: 'individual', visibility: 'public',
    summary: 'Nasce o segundo filho de Harry e Gina.', publicSummary: 'Nasce Alvo Severo Potter.', window: span(D(2005), D(2006, 12, 31), 'approx-year'),
    participants: [P('ginny-weasley', 'mãe')], conditions: all(fact('harry.married-ginny', true), alive('ginny-weasley'), alive('harry-potter'), happened('hist.birth-james-sirius')),
    consequences: [cq('born', 'Alvo Severo passa a existir.', 'individual', [setF('born:char.albus-severus-potter', true)])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.birth-lily-luna', name: 'Nascimento de Lílian Luna Potter', category: 'generation', period: 'Anos 2000', importance: 'individual', visibility: 'public',
    summary: 'Nasce a filha mais nova de Harry e Gina.', publicSummary: 'Nasce Lílian Luna Potter.', window: span(D(2007), D(2008, 12, 31), 'approx-year'),
    participants: [P('ginny-weasley', 'mãe')], conditions: all(fact('harry.married-ginny', true), alive('ginny-weasley'), alive('harry-potter'), happened('hist.birth-albus-severus')),
    consequences: [cq('born', 'Lílian Luna passa a existir.', 'individual', [setF('born:char.lily-luna-potter', true)])],
    source: src('inferred', 7), resolution: 'aggregate',
  }),
  ev({
    id: 'hist.albus-to-hogwarts', name: 'Alvo Severo parte para Hogwarts', category: 'generation', period: '1º de setembro de 2017', importance: 'individual', visibility: 'public',
    summary: 'Dezenove anos depois da batalha, o filho de Harry embarca no Expresso de Hogwarts.',
    publicSummary: 'Uma nova geração embarca na plataforma nove e meia.', window: on(2017, 9, 1),
    participants: [P('char.albus-severus-potter', 'aluno')], conditions: all(alive('char.albus-severus-potter'), fact('hogwarts.open', true)),
    consequences: [cq('school', 'Uma nova geração chega a Hogwarts.', 'individual', [])],
    source: src('explicit', 7), resolution: 'aggregate',
  }),

  /* ---------------- Originais: objetivos persistentes e recorrências ---------------- */
  ev({
    id: 'hist.voldemort-new-attempt', name: 'Nova tentativa de retorno', category: 'goal', period: 'Qualquer época', importance: 'national', visibility: 'secret',
    summary: 'Ainda sem corpo, Voldemort tenta outra vez com o servo que tem — se tiver um.',
    publicSummary: 'Rumores sombrios: Você-Sabe-Quem estaria de volta.', window: span(D(1996, 1, 1), D(9999, 12, 31), 'year'),
    participants: [P('tom-riddle', 'renascido', false)], causes: ['hist.voldemort-return'],
    conditions: all(goal('goal.voldemort-return', 'active'), VOLDEMORT_BODILESS, ANY_HORCRUX, fact('voldemort.servant', 'wormtail'), alive('peter-pettigrew'), legal('peter-pettigrew', 'presumed-dead', 'fugitive'), { k: 'event', id: 'hist.voldemort-return', is: ['unresolved', 'impossible', 'prevented'], dep: 'temporal' }),
    consequences: [cq('body', 'Voldemort recupera um corpo por outro caminho.', 'national', [setF('voldemort.state', 'embodied'), setF('war.second', 'active'), goalTo('goal.voldemort-return', 'achieved'), goalTo('goal.voldemort-power', 'active')], { visibility: 'secret' })],
    source: src('original'), continuity: 'rpg-original', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.voldemort-fades', name: 'O que restava de Voldemort se perde', category: 'goal', period: 'Qualquer época', importance: 'national', visibility: 'secret',
    summary: 'Sem corpo e sem nenhuma horcrux, o que restava de Voldemort deixa de existir.',
    publicSummary: '', window: span(D(1981, 11, 1), D(9999, 12, 31), 'year'), participants: [P('tom-riddle', 'espírito', false)],
    conditions: all(alive('tom-riddle'), VOLDEMORT_BODILESS, HORCRUXES_GONE),
    consequences: [cq('gone', 'Voldemort deixa de existir.', 'national', [setF('voldemort.state', 'destroyed'), kill('tom-riddle', 'Sem corpo e sem horcruxes, deixou de existir.'), goalTo('goal.voldemort-return', 'impossible', 'Não restou nada dele.'), goalTo('goal.voldemort-power', 'impossible', 'Não restou nada dele.')], { visibility: 'secret' })],
    source: src('original'), continuity: 'rpg-original', resolution: 'aggregate',
  }),
  ev({
    id: 'hist.quidditch-world-cup', name: 'Copa Mundial de Quadribol', category: 'sport', period: 'A cada quatro anos', importance: 'international', visibility: 'public',
    summary: 'Seleções de todo o mundo disputam a Copa; o campeão é decidido em campo.',
    publicSummary: 'Começa mais uma Copa Mundial de Quadribol.', window: on(1998, 8, 1), conditions: fact('secrecy.statute', true),
    recurrence: { everyYears: 4, maxOccurrences: 400 },
    consequences: [cq('cup', 'Uma seleção é campeã mundial.', 'international', [])],
    news: { channel: 'prophet', headline: 'Copa Mundial de Quadribol', text: 'Torcedores do mundo inteiro se reúnem num estádio escondido dos trouxas para mais uma final.' },
    source: src('original'), continuity: 'rpg-original', resolution: 'aggregate',
  }),
];

/** Equipes possíveis da Copa (originais; o vencedor é sorteado pela semente da campanha). */
export const WORLD_CUP_TEAMS = ['Irlanda', 'Bulgária', 'Brasil', 'Inglaterra', 'Escócia', 'País de Gales', 'França', 'Alemanha', 'Peru', 'Japão', 'Egito', 'Estados Unidos', 'Noruega', 'Uganda', 'Austrália'];
