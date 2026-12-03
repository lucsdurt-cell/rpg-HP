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
