# Etapa 08 — Linha temporal dinâmica, efeito borboleta e história alternativa (v0.8.0)

Documento central da etapa. Os detalhes de cada parte ficam nos guias abaixo, sem repetição:

| Guia | Assunto |
|------|---------|
| `HISTORICAL_TIMELINE.md` | As três camadas (cânone, campanha, potencial) e o ciclo de vida de um acontecimento |
| `HISTORICAL_EVENT_SCHEMA.md` | Formato das definições (`types/history.ts`) e do estado da campanha (`historySchemas.ts`) |
| `CAUSALITY_ENGINE.md` | Condições, dependências, fila de reavaliação, permanência, resolução e determinismo |
| `BUTTERFLY_EFFECT.md` | Como uma mudança se propaga, proporcionalidade e exemplos verificados nos testes |
| `TIMELINE_DIVERGENCE.md` | Divergências registradas, memória causal e correções |
| `ALTERNATE_HISTORY.md` | Modos (rígido, dinâmico, alternativo, sandbox, personalizado) e alterações iniciais |
| `HISTORICAL_VISIBILITY.md` | Conhecimento do protagonista × do jogador, notícias, spoilers e comparação com os livros |
| `HISTORICAL_SIMULATION.md` | Sincronização com o relógio, limites, desempenho medido e persistência |

## O que foi entregue (blocos 8A–8L)

- **8A — Análise:** o relógio da etapa 4 continua sendo a única fonte de tempo; a história é uma
  camada opcional `campaign.state.history` com versão própria (`HISTORY_SCHEMA_VERSION = 1`).
  Campanhas anteriores não precisam de migração.
- **8B — Contratos:** tipos de definição (`src/types/history.ts`), esquemas Zod do estado e dos
  comandos (`src/services/validation/historySchemas.ts`), regras (`src/data/rules/historyRules.ts`).
- **8C — Cânone:** 72 acontecimentos de 980 a 2017 (`src/data/history/events.ts`): 63 dos livros,
  2 de material complementar e 7 originais do RPG (investigação do rato, inocentamento de Sirius,
  fuga antecipada de Pettigrew, estudo do diário, nova tentativa de retorno, Voldemort se perde,
  Copa Mundial recorrente). 51 pessoas acompanhadas, 9 objetos únicos, 5 objetivos persistentes
  (`src/data/history/world.ts`). Textos são resumos originais; nenhum trecho dos livros.
- **8D — Motor causal:** `src/engine/history/{registry,conditions,core}.ts`. 277 condições atômicas,
  385 ligações no índice de dependências, 100 consequências, 6 desfechos alternativos.
- **8E — Comandos:** `src/engine/history/commands.ts` (intervir, aprender, contar, morte, objeto,
  configuração, alterações iniciais, correção, acontecimento original). 8 intervenções e 4
  alterações iniciais (`src/data/history/interventions.ts`).
- **8F — Integração:** a loja sincroniza a história depois de turnos, continuações, treino/descanso
  diretos e avanços de tempo (`withHistory` em `stores/campaignStore.ts`); `dispatchHistory` para a
  configuração. Olhar a página nunca passa o tempo.
- **8G — Narrador:** notícias entregues viram cenas de notícia e memória histórica; oportunidades
  reais viram ponto de decisão `historical` com duas escolhas neutras ("agir" × "deixar para lá");
  o teste é do motor (`narrative-resolve`). O narrador com IA recebe só o que o protagonista sabe
  (`historia_da_campanha`). O fluxo da 7.2 continua igual ("Próximo", escolhas sem duração).
- **8H — Interface:** módulo **Linha do tempo** (`/campanha/linha-do-tempo`) com as abas
  Acontecimentos (filtros e paginação), Mudanças, Causas, Comparar com os livros (desligada por
  padrão, com aviso de spoiler) e Configuração.
- **8I–8J — Testes e desempenho:** ver `docs/TESTS.md` (execução de 04/12/2026).
- **8K–8L — Documentação, versão e entrega.**

## Decisões

- Nenhum segundo relógio: a avaliação vai até `state.time.clock.now`, orientada a acontecimentos.
- Nenhum destino obrigatório: o desfecho original só acontece com as condições satisfeitas; nada é
  recriado nem ressuscitado para "voltar ao cânone".
- Sorteios por hash da semente da campanha (mesmo estado + mesmas decisões = mesmo resultado).
- O resultado de uma intervenção com teste vem só do motor; o jogador e a IA não declaram sucesso.
- A IA só pode registrar acontecimentos originais pequenos (`AI_ALLOWED_HISTORY_COMMANDS`).

## Limitações conhecidas

- A biblioteca modela os grandes acontecimentos 1991–1998 com mais detalhe; antes e depois disso a
  resolução é agregada. Vidas de NPCs fora desses acontecimentos ficam para a etapa 9.
- Só 8 intervenções existem; outras ações do jogador ainda não mudam a história fora delas.
- Num mundo em que Voldemort não volta, não há outro antagonista que ocupe o lugar dele: a "nova
  tentativa" só acontece com um servo, e outros servos possíveis não foram modelados.
- A Enciclopédia ainda não mostra o estado da campanha (vivo/morto, objeto destruído) nos verbetes.
- O narrador local conta a notícia pelo texto do registro; não há cenas de reação específicas.
