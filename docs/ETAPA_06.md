# Etapa 06/20 — Mestre narrativo, inteligência artificial, capítulos e liberdade de ação

Versão pretendida: **0.6.0**. Registro dos requisitos para retomar o trabalho em outra conversa. A
especificação integral (180 seções) foi entregue pelo usuário; este arquivo resume cada grupo de
seções e o estado **real**.

Legenda: ✅ implementado e testado · ◐ preparado/parcial · ✗ não feito.

Leitura prévia feita: `CLAUDE.md`, `PROJECT_STATUS.md`, `docs/ROADMAP.md`, `docs/ARCHITECTURE.md`,
`docs/GAME_RULES.md`, `docs/BALANCING.md`, `docs/TIME_SYSTEM.md`, `docs/SAVE_SYSTEM.md`,
`docs/MEMORY_SYSTEM.md`, `docs/CONTEXT_RETRIEVAL.md`.

## Pendências anteriores encontradas (§1)

- Promessas (etapa 5): criar e resolver já existiam; faltava aceitar **decisão** como evidência e
  um teste de interface de ponta a ponta. Corrigido antes de iniciar a etapa 6.
- `PROJECT_STATUS.md` dizia "Projeto não está em Git"; o projeto agora está no GitHub.
- A ação personalizada e as escolhas da campanha real eram só contratos visuais (etapa 1): nenhuma
  resolução existia. É o objetivo desta etapa.

## Decisões de arquitetura

- **Estado narrativo** em `campaign.state.narrative`, campo **opcional** com `schemaVersion` próprio.
  Campanhas das etapas 2–5 continuam válidas sem migração (o campo ausente = narrativa não iniciada);
  checkpoints, exportação, restauração e soma de verificação passam a incluí-lo automaticamente.
  O estado guarda só a cena atual, cabeçalhos recentes e janelas limitadas; capítulos concluídos vão
  para a memória (registro `chapter` + texto integral em `bodies`).
- **Aleatoriedade:** testes de capacidade e reações de NPCs usam o fluxo persistido `narrative` do
  gerador da etapa 3 (comando de motor `narrative-resolve`, idempotente por `operationId`). Textos usam
  variação derivada de hash (sem estado) e nunca consomem os fluxos persistidos.
- **IA externa** só por um proxy pequeno (`server/`), com a chave em variável de ambiente do
  servidor. O navegador guarda apenas a configuração sem segredos. Sem proxy, o provedor local por
  regras atende.

## Blocos internos

| Bloco | Conteúdo | Estado |
|---|---|---|
| 6A | Arquitetura narrativa, cenas, capítulos, arcos e estado | ✅ (arcos: só o arco inicial e transições básicas) |
| 6B | Escolhas variadas, humor e liberdade de ação | ✅ |
| 6C | Interpretação, validação e resolução mecânica | ✅ (interpretação local por regras) |
| 6D | Diálogos, reações e consequências | ✅ (NPCs reagem; iniciativas próprias ficam para a etapa 8) |
| 6E | Memória, contexto e consistência narrativa | ✅ (validação + descarte com fallback; sem reparo automático) |
| 6F | Provedores de IA, segurança e modo local | ◐ local completo; IA externa via proxy implementada e testada só com respostas simuladas |
| 6G | Tempo, rotinas, salvamentos e recuperação | ✅ |
| 6H | Interface, personalização e responsividade | ✅ |
| 6I | Testes, benchmarks e documentação | ✅ (ver docs/TESTS.md) |

## Requisitos por grupo de seções

| § | Requisito | Estado | Onde |
|---|---|---|---|
| 2–6 | Liberdade de ação; intenção ≠ tentativa ≠ resultado; papéis separados | ✅ | `engine/narrative/turn.ts` |
| 7 | Ciclo principal sem duplicação em retentativas | ✅ | `runTurn` + `operationId` por ação |
| 8 | Módulos independentes | ✅ | `engine/narrative/*`, `services/narrative/*` |
| 9 | Estado narrativo por campanha; recarregar não cria cena | ✅ | `state.ts`, teste `narrativeStore` |
| 10–11 | Início a partir da criação; primeira cena sem inventar | ✅ | `subject.ts`, `scenes.ts`, `data/narrative/places.ts` |
| 12–13 | Estrutura e tipos de cena (22 tipos) | ✅ | `narrativeSchemas.ts` |
| 14–15 | Capítulos e encerramento (nunca com decisão pendente) | ✅ | `chapters.ts` |
| 16–18 | Arcos dinâmicos, narrativa emergente | ◐ | `arcs.ts` (arco inicial; arcos novos dependem de acontecimentos da etapa 8) |
| 19–31 | Geração de escolhas (6–12, variedade, humor, estúpidas, absurdas, passivas, ordenação, etiquetas) | ✅ | `choiceGenerator.ts` |
| 32 | Riscos só quando conhecidos | ✅ | `choiceSchema.riskNote` |
| 33–41 | Ação personalizada, fidelidade, compostas, condicionais, ambíguas, resultado declarado, impossíveis | ✅ | `interpreter.ts` |
| 42 | Mecânicas futuras com limitação discreta | ✅ | `actionCatalog.ts` (`unsupported` + etapa) |
| 43–45 | Catálogo, comandos estruturados, validação | ✅ | `actionCatalog.ts`, `validator.ts` |
| 46–52 | Testes de capacidade, dificuldade, aleatoriedade determinística, resultados graduais | ✅ | `mechanics/abilityCheck.ts`, `resolver.ts` |
| 53–55 | Consequências proporcionais, futuras e ausência de consequência | ✅ | `consequences.ts` |
| 56–57 | Controle do protagonista; atributos ≠ comportamento | ✅ | instruções do mestre + validador |
| 58–64 | Diálogos, reações, recusas | ✅ / ◐ | `dialogue.ts` (iniciativas espontâneas de NPCs: etapa 8) |
| 65–69 | Estilo, extensão, diálogos, perspectiva, ritmo | ✅ | preferências em Configurações |
| 70–75 | Cotidiano, ignorar a história, avanço, decisões pendentes | ✅ / ◐ | eventos dramáticos e delegação ficam para a etapa 8 |
| 76–82 | Integração com tempo, rotinas, projetos, avanços, relatórios | ✅ | `occupyWith`, `time-command`, `followUp` |
| 83–91 | Contexto, consistência, regeneração, novas opções, correções | ✅ / ◐ | sem reparo automático do texto da IA (descarta e usa o local) |
| 92–93 | Pedidos ao mestre; modos de entrada | ✅ | modo `master`, `NarrativeComposer` |
| 94–102 | Provedores, configuração sem segredos, backend opcional, custos, modo local | ✅ / ◐ | integração real não testada (sem credenciais) |
| 103–108 | Instruções versionadas, respostas estruturadas, injeção, autoridade | ✅ | `masterInstructions.ts`, `aiSchemas.ts`, `consistency.ts` |
| 109–114 | Confirmação, idempotência, falhas | ✅ / ◐ | sem streaming; cancelamento só por tempo máximo |
| 115–120 | Consumo, limites por sessão, privacidade | ✅ / ◐ | sem cache de respostas nem estimativa de preço (não inventamos valores) |
| 121–137 | Interface narrativa, escolhas, ação livre, rascunho, histórico, retomada, personalização | ✅ | `pages/campaign/story/*` |
| 138–141 | Lore provisória; preparação para etapas 8 e 9 | ✅ | lugares e NPCs genéricos originais |
| 142–147 | Navegação, contraste, responsividade, acessibilidade | ✅ | auditoria de contraste (ver TESTS.md) |
| 148–149 | Modelos de dados e serviços | ✅ | `narrativeSchemas.ts` |
| 150–172 | Testes, aceitação e benchmarks | ✅ | `narrative*.test.ts(x)` |
| 173 | Limites da etapa respeitados (sem combate, quadribol, poções etc.) | ✅ | ações `unsupported` com etapa |
| 174–175 | Documentação e regras permanentes | ✅ | docs/*, CLAUDE.md |

## Ponto de retomada

Etapa 6 implementada (versão 0.6.0). Pendências honestas: integração com um modelo real nunca foi
executada (exige credenciais no proxy); arcos dinâmicos, eventos dramáticos e iniciativas de NPCs
dependem da etapa 8; sem streaming de texto.
