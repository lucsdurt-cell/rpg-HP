# Política de fidelidade ao universo

Projeto de fã sem fins comerciais. Harry Potter e Wizarding World pertencem a seus titulares.
Não usamos imagens oficiais dos filmes; recursos visuais são originais (SVG/CSS).

## Níveis de fonte

Toda informação do banco de conhecimento (etapa 7 em diante) será marcada com um nível:

1. **Cânone confirmado** — fatos dos sete livros principais.
2. **Informação oficial complementar** — outros materiais oficiais (livros complementares,
   textos publicados pela autora, roteiros oficiais). Em conflito, o nível 1 prevalece.
3. **Interpretação** — dedução coerente para preencher lacunas. Sempre identificada como tal
   e nunca apresentada como fato.
4. **Conteúdo original de campanha** — criado durante uma campanha específica; vale apenas nela.

Registro no código: `src/data/encyclopedia/structure.ts#SOURCE_TIERS`.

## Regras

- O cânone define o estado inicial do mundo, não o seu destino.
- Alterações provocadas pelo jogador são registradas como conteúdo de campanha, nunca
  reescrevem o banco de conhecimento canônico.
- Personagens canônicos mantêm personalidade coerente com as fontes até que eventos da
  campanha justifiquem mudanças.
- Dados demonstrativos (`src/data/demo/`) são fictícios. Na demonstração da etapa 1,
  Tomás Wrenfield e Oriel Hastings são personagens **originais**; Irma Pince é **canônica**
  (marcada na interface).

## Classificação de talentos e épocas (etapa 2)

- `data/creation/talents.ts`: cada talento declara `sourceClass` — **canon** (metamorfomagia,
  legilimência natural, ofidioglossia, vidência) ou **original** (predisposições do jogo: memória
  excepcional, reserva excepcional, afinidades, intuição sem varinha, mente resistente).
  Memória fotográfica literal só existe como talento personalizado.
- `data/creation/eras.ts`: cada época e marco declara certeza — **canon** (ex.: 1689 Estatuto de
  Sigilo, 1945 derrota de Grindelwald, 1981 queda de Voldemort, 1991 ingresso de Harry, 1998
  Batalha de Hogwarts, 2017 ingresso de Alvo), **estimate** (fundação de Hogwarts ~993, era
  medieval) ou **campaign** (futuro distante, período personalizado). Nenhum fato novo foi
  inventado; contexto político e institucional detalhado fica para a etapa 7.
- Nomes gerados vêm de pools culturais comuns, sem nomes de personagens canônicos.

## Biblioteca de lore dos sete livros (etapa 7, v0.7.3-alpha.1)

Código: `src/data/lore/` (dados), `src/engine/lore/` (regras puras), `src/engine/reference/` e
`src/services/reference/` (livros importados pelo jogador). Versão: `LORE_LIBRARY_VERSION`.

### O que existe
- **414 verbetes** com ids estáveis `prefixo.slug`: 123 personagens, 60 lugares, 10 instituições,
  5 organizações, 27 famílias, 33 acontecimentos (1943–1998), 15 disciplinas, 43 feitiços,
  13 poções, 11 ingredientes e plantas, 27 espécies de criaturas, 12 animais com nome, 20 objetos,
  5 vassouras, esporte, transportes, leis e conceitos.
- Todos os textos são **resumos originais**; nenhum trecho dos livros está no repositório, no
  bundle ou no site. Nomes seguem a tradução brasileira, conferidos por busca nos livros.
- Proveniência por verbete (`provenance`): livro de origem e `verification` — `checked` só quando
  a data ou o nome foi conferido no texto (9 acontecimentos com datas conferidas); o resto fica
  `unverified` até conferência.
- Segredos (`secret`, `knownBy`) nunca aparecem na Enciclopédia nem no contexto do narrador.

### Como o jogo usa
- **Narrador:** `engine/lore/canon.ts` calcula a equipe de Hogwarts do ano letivo (vice-diretora,
  guarda-caça, bibliotecária…) e a "época" (fatos públicos e acontecimentos **anteriores ao início
  da campanha**). Papéis sem data só valem entre 1991 e 1998. Campanhas "sandbox" não usam cânone.
- **Enciclopédia:** pesquisa, categorias e detalhe; dentro de uma campanha esconde acontecimentos
  e verbetes posteriores à data do jogo.
- **Instruções do mestre 0.7.3-1:** regra 10 — usar época e trechos como referência, sem copiar
  frases nem antecipar acontecimentos.

### Livros importados pelo jogador (opcional)
- Em **Configurações → Livros de referência** o jogador escolhe os próprios arquivos `.txt` dos
  livros. O texto fica **só no IndexedDB deste navegador** (`wwrpg-reference`), separado das
  campanhas: não entra em salvamentos, exportações, checkpoints nem no repositório.
- O jogo detecta o livro pelo título, divide em trechos por capítulo e indexa termos.
- Só o **WebLLM (local)** recebe trechos (até 2 por turno, 1 por cena de passagem, 700 caracteres),
  como dado não confiável, e apenas de livros cujo ano letivo já começou na data da campanha
  (sem spoilers). O proxy pago nunca recebe trechos. Sandbox não recebe nenhum.
- Remover um livro (ou todos) nunca toca em campanhas.

## Linha temporal histórica (etapa 8, v0.8.0)

- Os acontecimentos com data ficam em `src/data/history/events.ts` (72, de 980 a 2017), ligados à
  biblioteca por `loreId` e `locationId` quando existe verbete. Pessoas acompanhadas usam os ids da
  biblioteca (`char.*`, `ind.nagini`); nascimentos e mortes de referência vêm dos verbetes.
- Textos são resumos originais com proveniência (`books`, `supplement`, `rpg-original`); os livros
  importados pelo jogador nunca entram nas definições.
- A biblioteca de lore continua descrevendo o cânone; o estado da campanha (quem vive, o que foi
  destruído) fica em `state.history` e aparece no módulo Linha do tempo.

## Personalidades e relações canônicas (etapa 9, v0.9.0)

- 24 perfis de personalidade e voz escritos como **estimativas originais** (traços, valores, assuntos,
  hábitos verbais descritos — nunca falas dos livros). Os demais personagens da biblioteca ganham um
  perfil básico estimado a partir dos dados de lore, marcado como tal.
- Relações semeadas só quando já existem antes da campanha (famílias, equipe de Hogwarts, Draco e
  amigos de infância, gêmeas Patil, time da Grifinória). Amizades que nascem nos livros (o trio, por
  exemplo) não são semeadas: precisam surgir da convivência.
- Seis segredos sociais e duas ações históricas autônomas (Hermione e Rony sobre o rato), em resumos
  originais; no cânone ninguém sabe dessas coisas nessas datas, então nada muda sem intervenção.

## Hogwarts (etapa 10, v0.10.0)

- Disciplinas, salas, professores por época, regulamento, lugares, livros e clubes em `src/data/school/*`.
  Nomes da tradução brasileira; descrições são resumos originais (nenhum trecho dos livros).
- Perfis de ensino dos professores são estimativas de design a partir do retrato dos livros, com
  referências marcadas como explícitas, inferência ou design.
- Clubes canônicos só existem nos anos em que existiram; o grupo secreto de defesa só existe se a história
  da campanha o produzir.
