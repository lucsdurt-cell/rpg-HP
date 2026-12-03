/**
 * Textos do narrador local para tentativas e resultados (etapa 6, §50, §82). O resultado vem
 * pronto do motor: o texto só o descreve, nunca o altera. Sem adjetivos de gênero do protagonista
 * fora dos marcadores ⟪m|f|n⟫. {t} = nome de quem é alvo; {x} = trecho de detalhe observado.
 */
export type Bucket = 'great' | 'ok' | 'mixed' | 'bad' | 'worse' | 'auto';

export const ATTEMPT: Record<string, string[]> = {
  say: ['⟨Você fala|{n} fala|Falo⟩.', '⟨Você diz|{n} diz|Digo⟩ o que pensa.'],
  ask: ['⟨Você pergunta|{n} pergunta|Pergunto⟩ a {t}.', '⟨Você se vira para|{n} se vira para|Viro-me para⟩ {t} com uma pergunta.'],
  persuade: ['⟨Você tenta convencer|{n} tenta convencer|Tento convencer⟩ {t}.'],
  negotiate: ['⟨Você propõe|{n} propõe|Proponho⟩ um acordo a {t}.'],
  deceive: ['⟨Você inventa|{n} inventa|Invento⟩ uma história com a cara mais séria possível.', '⟨Você mente|{n} mente|Minto⟩ sem piscar.'],
  joke: ['⟨Você solta|{n} solta|Solto⟩ a piada no momento que parece certo.', '⟨Você não resiste|{n} não resiste|Não resisto⟩ e faz graça.'],
  provoke: ['⟨Você provoca|{n} provoca|Provoco⟩ {t} de propósito.'],
  apologize: ['⟨Você pede|{n} pede|Peço⟩ desculpas.'],
  help: ['⟨Você oferece|{n} oferece|Ofereço⟩ ajuda.'],
  refuse: ['⟨Você recusa|{n} recusa|Recuso⟩.'],
  accept: ['⟨Você aceita|{n} aceita|Aceito⟩.'],
  'change-subject': ['⟨Você muda|{n} muda|Mudo⟩ de assunto sem cerimônia.'],
  promise: ['⟨Você faz|{n} faz|Faço⟩ uma promessa a {t}.'],
  challenge: ['⟨Você desafia|{n} desafia|Desafio⟩ {t}, em voz alta.'],
  observe: ['⟨Você observa|{n} observa|Observo⟩ com atenção.', '⟨Você fica|{n} fica|Fico⟩ um tempo só olhando, sem pressa.'],
  investigate: ['⟨Você começa|{n} começa|Começo⟩ a procurar com método.'],
  sneak: ['⟨Você tenta|{n} tenta|Tento⟩ não chamar atenção.'],
  move: ['⟨Você segue|{n} segue|Sigo⟩ para outro lugar.'],
  leave: ['⟨Você vai|{n} vai|Vou⟩ embora.'],
  flee: ['⟨Você sai|{n} sai|Saio⟩ às pressas.'],
  'interact-object': ['⟨Você mexe|{n} mexe|Mexo⟩ no que está ao alcance.'],
  wait: ['⟨Você espera|{n} espera|Espero⟩. O mundo não para por isso.'],
  'stay-silent': ['⟨Você fica|{n} fica|Fico⟩ em silêncio.'],
  ignore: ['⟨Você ignora|{n} ignora|Ignoro⟩ o que está acontecendo.'],
  'continue-activity': ['⟨Você continua|{n} continua|Continuo⟩ o que estava fazendo.'],
  study: ['⟨Você abre|{n} abre|Abro⟩ os livros e se concentra.'],
  review: ['⟨Você revisa|{n} revisa|Reviso⟩ o que já viu.'],
  practice: ['⟨Você se exercita|{n} se exercita|Exercito-me⟩.'],
  meditate: ['⟨Você fecha|{n} fecha|Fecho⟩ os olhos e respira devagar.'],
  read: ['⟨Você lê|{n} lê|Leio⟩ por prazer.'],
  rest: ['⟨Você descansa|{n} descansa|Descanso⟩ um pouco.'],
  sleep: ['⟨Você dorme|{n} dorme|Durmo⟩.'],
  eat: ['⟨Você come|{n} come|Como⟩.'],
  walk: ['⟨Você caminha|{n} caminha|Caminho⟩ sem pressa.'],
  'write-note': ['⟨Você escreve|{n} escreve|Escrevo⟩ no diário.'],
  feign: ['⟨Você finge|{n} finge|Finjo⟩, com todo o empenho.'],
  perform: ['⟨Você faz|{n} faz|Faço⟩ exatamente o que tinha em mente, por mais estranho que pareça.'],
  improvise: ['⟨Você tenta|{n} tenta|Tento⟩: “{a}”.'],
  'cast-spell': ['⟨Você tenta|{n} tenta|Tento⟩ fazer magia de propósito.'],
  duel: ['⟨Você parte|{n} parte|Parto⟩ para o confronto.'],
  quidditch: ['⟨Você propõe|{n} propõe|Proponho⟩ uma partida.'],
  trade: ['⟨Você trata|{n} trata|Trato⟩ de compra e venda.'],
  brew: ['⟨Você tenta|{n} tenta|Tento⟩ preparar algo.'],
  transform: ['⟨Você tenta|{n} tenta|Tento⟩ se transformar.'],
  'project-work': ['⟨Você trabalha|{n} trabalha|Trabalho⟩ no projeto.'],
};

/** Resultado por grupo de ação e faixa. Ações sem teste usam `auto`. */
export const RESULT: Record<string, Partial<Record<Bucket, string[]>>> = {
  persuade: {
    great: ['{t} se deixa convencer — e parece até gostar da ideia.'], ok: ['{t} acaba concordando.'],
    mixed: ['{t} concorda só em parte, com condições.', '{t} não diz sim nem não: vai pensar.'], bad: ['{t} não se convence.'], worse: ['{t} não se convence e fica com uma impressão pior do que antes.'],
  },
  negotiate: { great: ['O acordo sai melhor do que o esperado.'], ok: ['Vocês chegam a um acordo.'], mixed: ['A contraproposta não é bem o que ⟨você queria|{n} queria|eu queria⟩.'], bad: ['Não há acordo.'], worse: ['A negociação azeda.'] },
  deceive: {
    great: ['A mentira cola perfeitamente.'], ok: ['Parece que acreditaram.'], mixed: ['Acreditam — por enquanto. Há uma sombra de dúvida.'],
    bad: ['Ninguém acredita muito.'], worse: ['A mentira é percebida na hora.'],
  },
  joke: { great: ['A piada funciona de verdade.'], ok: ['A piada funciona.'], mixed: ['A piada arranca uma reação morna.'], bad: ['A piada não pega.'], worse: ['A piada cai mal, muito mal.'] },
  provoke: { great: ['A provocação acerta em cheio.'], ok: ['A provocação surte efeito.'], mixed: ['A provocação passa quase despercebida.'], bad: ['A provocação não faz efeito nenhum.'], worse: ['A provocação volta contra ⟨você|{n}|mim⟩.'] },
  observe: { great: ['Um detalhe salta aos olhos: {x}'], ok: ['⟨Você nota|{n} nota|Noto⟩ algo: {x}'], mixed: ['Há algo ali, mas é difícil dizer o quê.'], bad: ['Nada de relevante chama a atenção.'], worse: ['Nada chama a atenção — e alguém percebe ⟨você|{n}|me⟩ olhando demais.'] },
  investigate: { great: ['A busca rende uma pista clara: {x}'], ok: ['A busca rende algo: {x}'], mixed: ['Só uma pista vaga.'], bad: ['A busca não dá em nada.'], worse: ['A busca não dá em nada e chama atenção indesejada.'] },
  sneak: { great: ['Ninguém percebe nada.'], ok: ['Ninguém parece perceber.'], mixed: ['Quase — alguém olha na direção errada na hora certa.'], bad: ['Não dá para passar despercebido.'], worse: ['Alguém percebe na hora, sem a menor dúvida.'] },
  flee: { great: ['A saída é rápida e limpa.'], ok: ['⟨Você consegue|{n} consegue|Consigo⟩ sair.'], mixed: ['A saída não é nada elegante, mas funciona.'], bad: ['A fuga não sai como planejado.'], worse: ['A fuga termina num tropeço constrangedor.'] },
  feign: { great: ['A atuação é convincente.'], ok: ['Parece que acreditaram.'], mixed: ['Metade das pessoas acredita; a outra metade troca olhares.'], bad: ['Ninguém acredita.'], worse: ['A encenação é desmascarada na hora.'] },
  default: { great: ['Dá mais certo do que o esperado.'], ok: ['Dá certo.'], mixed: ['Dá certo só em parte.'], bad: ['Não dá certo.'], worse: ['Dá errado — e deixa marcas.'], auto: [''] },
};

export const MIXED_COST = ['Mas tem um custo: o momento fica estranho por um tempo.', 'Mas não sem deixar uma impressão desconfortável.'];

export const PASSIVE_WORLD = [
  'Ao redor, a vida segue: conversas continuam, alguém passa, o tempo corre.',
  'Ninguém espera por ⟨você|{n}|mim⟩: as coisas continuam acontecendo.',
  'O momento passa. Outras pessoas tomam as próprias decisões.',
];

export const UNSUPPORTED_NOTE = (stage: number) => `Limitação do jogo: a parte mecânica desta ação depende da etapa ${stage}. A tentativa e as reações foram narradas; nenhum resultado foi inventado.`;
export const SPELL_ATTEMPT = ['Por um instante, algo parece prestes a acontecer… e não acontece. Magia controlada ainda exige aprendizado de verdade.', 'Um formigamento passa pelos dedos e some. Nada de controlável.'];
export const IMPOSSIBLE_TEXT = 'Isso não muda a realidade: declarar que algo existe ou que um resultado aconteceu não o torna verdadeiro. O estado do mundo continua o mesmo — ⟨você pode|{n} pode|posso⟩ tentar uma ação para chegar lá.';
