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
  gerador da etapa 3 (comando de motor `ability-check`, idempotente por `operationId`). Textos usam
  variação derivada de hash (sem estado) e nunca consomem os fluxos persistidos.
- **IA externa** só por um proxy pequeno (`server/`), com a chave em variável de ambiente do
  servidor. O navegador guarda apenas a configuração sem segredos. Sem proxy, o provedor local por
  regras atende.

## Blocos internos

| Bloco | Conteúdo | Estado |
|---|---|---|
| 6A | Arquitetura narrativa, cenas, capítulos, arcos e estado | ✗ |
| 6B | Escolhas variadas, humor e liberdade de ação | ✗ |
| 6C | Interpretação, validação e resolução mecânica | ✗ |
| 6D | Diálogos, reações e consequências | ✗ |
| 6E | Memória, contexto e consistência narrativa | ✗ |
| 6F | Provedores de IA, segurança e modo local | ✗ |
| 6G | Tempo, rotinas, salvamentos e recuperação | ✗ |
| 6H | Interface, personalização e responsividade | ✗ |
| 6I | Testes, benchmarks e documentação | ✗ |

## Requisitos por grupo de seções

| § | Requisito | Estado | Onde |
|---|---|---|---|
| 2–6 | Liberdade de ação; intenção ≠ tentativa ≠ resultado; papéis separados | ✗ | |
| 7 | Ciclo principal de 20 passos, sem duplicação em retentativas | ✗ | |
| 8 | Módulos independentes (NarrativeEngine … LocalNarrativeProvider) | ✗ | |
| 9 | Estado narrativo por campanha; recarregar não cria cena | ✗ | |
| 10–11 | Início da campanha a partir da criação; primeira cena sem inventar | ✗ | |
| 12–13 | Estrutura e tipos de cena | ✗ | |
| 14–15 | Capítulos e encerramento (nunca com decisão pendente) | ✗ | |
| 16–18 | Arcos dinâmicos, narrativa emergente, protagonismo equilibrado | ✗ | |
| 19–31 | Geração de escolhas (6–12, variedade real, humor, estúpidas, absurdas, passivas, criativas, ordenação, etiquetas) | ✗ | |
| 32 | Riscos só quando conhecidos; modos de apresentação | ✗ | |
| 33–41 | Ação personalizada, fidelidade, texto exato, compostas, condicionais, ambíguas, resultado declarado, impossíveis | ✗ | |
| 42 | Mecânicas futuras: parte narrativa suportada + limitação discreta | ✗ | |
| 43–45 | Catálogo de ações, comandos estruturados, validação | ✗ | |
| 46–52 | Ações sem teste, testes de capacidade, dificuldade, aleatoriedade determinística, resultados graduais, sorte, consequências mecânicas | ✗ | |
| 53–55 | Consequências narrativas, futuras e ausência de consequência | ✗ | |
| 56–57 | Controle do protagonista; atributos ≠ comportamento | ✗ | |
| 58–64 | Diálogos, cenas coletivas, conhecimento e reações de NPCs, recusas, iniciativas, humor | ✗ | |
| 65–69 | Estilo, extensão, diálogos, perspectiva, ritmo | ✗ | |
| 70–75 | Cotidiano, eventos dramáticos controlados, ignorar a história, avanço, decisões pendentes, delegação | ✗ | |
| 76–82 | Integração com tempo, rotinas, projetos, avanços, interrupções, relatórios | ✗ | |
| 83–91 | Contexto, longo prazo, contexto individual, consistência, reparação, regeneração, novas opções, correções | ✗ | |
| 92–93 | Comandos fora da narrativa; modos de entrada | ✗ | |
| 94–102 | Provedores, configuração, chaves, backend opcional, custos, modo sem IA, provedor local, modo híbrido | ✗ | |
| 103–108 | Instruções do mestre versionadas, prompts por finalidade, respostas estruturadas e validadas, injeção, autoridade | ✗ | |
| 109–114 | Fluxo de confirmação, estados da interação, idempotência, cancelamento, falhas, streaming | ✗ | |
| 115–120 | Consumo, orçamento, cache, economia de chamadas, monitoramento, privacidade | ✗ | |
| 121–137 | Interface narrativa, diálogos, escolhas, ação personalizada, confirmações, painel, histórico, diário, resumos, retomada, personalização, modos | ✗ | |
| 138–141 | Lore provisória, fidelidade, preparação para etapas 8 e 9 | ✗ | |
| 142–147 | Navegação, contraste, responsividade, acessibilidade, desempenho | ✗ | |
| 148–149 | Modelos de dados e serviços | ✗ | |
| 150–172 | Testes, cenários de aceitação e benchmarks | ✗ | |
| 173 | Limites da etapa (sem combate, quadribol, lore completa etc.) | ✗ | |
| 174–175 | Documentação e regras permanentes no CLAUDE.md | ✗ | |

## Ponto de retomada

Etapa iniciada. Nenhum bloco concluído ainda.
