# Etapa 04/20 — Calendário, passagem do tempo e rotinas permanentes

Versão: **0.4.0** (regras temporais `TIME_RULES_VERSION = '0.4.0'`, esquema temporal
`TIME_SCHEMA_VERSION = 1`, campanha v3). Registro dos requisitos para retomar o trabalho em outra
conversa. O texto integral da especificação (112 seções) foi entregue pelo usuário; este arquivo
resume cada seção e o estado **real** de implementação.

Legenda: ✅ implementado e testado · ◐ preparado/parcial (contrato pronto, uso completo em etapa
futura) · ✗ não feito nesta etapa.

Referência técnica: `docs/TIME_SYSTEM.md`. Regras para o jogador: `docs/GAME_RULES.md`.
Parâmetros e medições: `docs/BALANCING.md`. Testes executados: `docs/TESTS.md`.

## Organização em blocos

| Bloco | Conteúdo | Estado |
|---|---|---|
| 4A | Relógio, calendário, durações, estações, idade, calendário escolar, períodos do dia | ✅ |
| 4B | Agenda, rotinas, recorrências, projetos, prioridades, conflitos, multitarefa, modelos | ✅ |
| 4C | Integração com treinamento, sono, alimentação, descanso, recuperação, sobrecarga | ✅ |
| 4D | Acontecimentos, dependências, decisões, interrupções, retomada, segredos | ✅ |
| 4E | Avanço orientado a eventos, blocos agrupados, equivalência, relatórios, histórico | ✅ |
| 4F | Interface, testes, auditoria de contraste, benchmarks e documentação | ✅ |

## Requisitos por seção

| § | Requisito | Estado | Onde |
|---|---|---|---|
| 1 | Continuidade (ler status, não quebrar etapas 1–3) | ✅ | migração v2 → v3; 246 testes anteriores continuam passando |
| 2–3 | Tempo como recurso finito; nada acontece instantaneamente | ✅ | `engine/time/*`, `engine/scheduler/*` |
| 4 | Relógio único em minutos inteiros; `world.currentDate` derivado | ✅ | `calendar.ts`, `state.time.clock` |
| 5 | Calendário gregoriano proléptico, anos 1–9999, bissextos | ✅ | `calendar.ts` · `timeCalendar.test.ts` |
| 6 | Unidades (minuto…século), meses pelo calendário | ✅ | `duration.ts` |
| 7 | Estações por hemisfério | ✅ | `seasons.ts` |
| 8 | Idade sempre calculada; 29/fev | ✅ | `age.ts` |
| 9 | Calendário escolar por ano letivo, natureza (canon/estimated/design), ajustes validados | ✅ | `academic.ts`, aba "Calendário escolar" |
| 10 | Períodos do dia como rótulos | ✅ | `dayPeriods.ts` |
| 11 | Modos de avanço (durações, próximo período, amanhã, próximo acontecimento/atividade/compromisso/objetivo/importante) | ✅ | `advance.ts` · `timeAdvance.test.ts` |
| 12 | Até uma data/hora exata; recusa passado e excesso | ✅ | idem |
| 13 | Políticas detalhada/equilibrada/acelerada/personalizada | ✅ | `timeRules.ts` `TimeAdvanceRules.policies` |
| 14 | Ações com duração calculada pelo motor (catálogo) | ✅ | `data/time/activityCatalog.ts` |
| 15 | Agenda: visões diária, semanal, mensal, **anual** e lista; compromissos com todos os campos; estados; edição de futuros | ✅ | `agendaView.ts`, `weekView.ts`, `yearView.ts`, `update-appointment` |
| 16–19 | Rotinas permanentes: estrutura, frequências, estados (ativa, pausada, bloqueada, suspensa, concluída, abandonada), reativação vinculada | ✅ | `routines.ts`, `recurrence.ts` · `timeRoutines.test.ts` |
| 20–22 | Projetos de longo prazo e simultâneos; esforço dividido, dependências, estágios | ✅ | `advance.ts` (esforço e estágios) · cenário "projetos simultâneos" |
| 23–25 | Prioridades, fixas × flexíveis, conflitos (reagendar/encurtar/pular/perguntar) | ✅ | `planner.ts` |
| 26 | Multitarefa compatível sem criar tempo | ✅ | `multitaskCompatible`, testes de 24 h |
| 27 | Orçamento temporal (24 h por dia, contado uma vez) | ✅ | `dailyBudget` · `timeRecovery.test.ts` |
| 28 | Modelos de rotina | ✅ | `data/time/routineTemplates.ts` |
| 29 | Desenvolvimento multidisciplinar permanente | ✅ | modelo multidisciplinar; cenário de 100 anos |
| 30 | Adaptação automática transparente (fadiga, substituta) | ✅ | `planner.ts`, Automação |
| 31 | Treinamento progressivo (objetivos, curva da etapa 3) | ✅ | objetivos `onReached`, `applyTraining` |
| 32 | Métodos personalizados: sequências de fases (duração, objetivo, atividade, pré-requisitos, resultado esperado, repetição) distribuídas em dias; eficiência pelas etapas, nunca pelo nome | ✅ | `define-method`, `methodSequence.ts`, padrão `cycle`, aba "Métodos de treino" · `timeMethodSequence.test.ts` |
| 33–36 | Sono (necessidade por idade, dívida), alimentação abstrata, descanso/lazer, recuperação | ✅ | `apply.ts`, `advance.ts` (fechamento do dia), `planner.ts` |
| 37 | Sobrecarga e excesso | ✅ | aviso > 12 h exigentes; adaptação por fadiga |
| 38 | Localização e deslocamentos (King's Cross, Hogwarts, casa…) | ✅ | `data/time/locations.ts` |
| 39 | Transportes mágicos | ◐ | catálogo com requisitos; só caminhada/trem/transporte trouxa usados; vassoura, Flu, Chave de Portal, aparatação e criaturas marcados "não implementado" |
| 40–41 | Acontecimentos programados e classificação por relevância | ✅ | `events.ts` |
| 42 | Interrupções (10 passos, destino preservado) | ✅ | `advance.ts` |
| 43 | Retomada com regra única | ✅ | `continueBlockReason` |
| 44 | Decisão automática por política | ✅ | `shouldStop`, Automação |
| 45 | Acontecimentos desconhecidos/ocultos sem spoiler (inclusive na interrupção) | ✅ | `SECRET_EVENT_REASON` · `timeEvents.test.ts` |
| 46–47 | Eventos históricos, dependências, simultâneos com ordem determinística | ✅ | `sortQueue`, `findDependencyCycle` |
| 48 | Processamento orientado a eventos | ✅ | janelas em `advance.ts` |
| 49–50 | Períodos longos e blocos adaptativos | ✅ | `tryBatch` |
| 51 | Equivalência entre modos (≤ 1 %) | ✅ | testes de equivalência; bench 0,008 % |
| 52 | Aleatoriedade determinística; prévias não consomem aleatoriedade | ✅ | funções puras sobre cópias; teste de determinismo |
| 53 | Prévia: planejamento × estimativa × resultado confirmado; sem segredos | ✅ | `previewAdvance` |
| 54 | Cancelamento em ponto seguro, preservando o processado | ✅ | `cancelAdvance` |
| 55 | Progresso visual (datas inicial/destino/processada, %, estado, cancelar) | ✅ | `advanceProgressView`, `AdvanceProgress.tsx` |
| 56 | Transação temporal em 13 passos | ✅ | `stepAdvance` + `time-block` |
| 57 | Persistência e recuperação (navegador fechado) | ✅ | `recoverAfterReload` |
| 58 | Expiração de modificadores pelo tempo de jogo | ✅ | `passTime` |
| 59–60 | Condições de execução; objetivos e marcos | ✅ | `planner.ts`, `advance.ts` (objetivos e marcos) |
| 61–64 | Relatórios de avanço, desenvolvimento, por atributo e de rotinas | ✅ | `ledger.ts`, `periodReport.ts` |
| 65–66 | Histórico e sumarização limitada | ✅ | `ledger.ts` |
| 67–68 | Rotinas em férias e situações excepcionais (variantes, ferimento grave) | ✅ | variantes; cenário "férias" |
| 69 | Mudanças de rotina ao longo da vida (sono por idade, escola → adulto) | ✅ | cenário de 100 anos |
| 70 | Vários personagens, relógio compartilhado | ◐ | `profiles[]` (até 50), participantes; só o protagonista é simulado (NPCs: etapa 9) |
| 71 | Níveis de simulação detalhado/intermediário/agregado | ◐ | campo `simulationLevel`; só o detalhado roda |
| 72 | Atividades compartilhadas (participantes, papéis, resultados individuais) | ◐ | participantes em compromissos e eventos; **papéis e resultados individuais não implementados** |
| 73–75 | Preparação para o mestre narrativo, ordens estruturadas, autoridade do motor | ✅/◐ | `AI_ALLOWED_TIME_COMMANDS` = consultar, propor compromisso, programar acontecimento; linguagem natural: etapa 6 |
| 76–77 | Interface de calendário e agenda (ano, mês, semana, hoje/amanhã, compromissos, lembretes, escolar) | ✅ | `pages/time/CalendarPage.tsx` |
| 78 | Interface de rotinas (estados, próxima ocorrência, duplicar, histórico, métodos) | ✅ | `RoutinesPage.tsx` |
| 79 | Interface de projetos (etapa atual, próxima sessão, tempo investido) | ✅ | `ProjectsPage.tsx` |
| 80–81 | Interface de avanço e de interrupção | ✅ | `TimePage.tsx` |
| 82–83 | Relatórios e gráficos temporais | ✅ | `ReportSection`, `HistorySection` |
| 84 | Configurações de automação (todas ligadas ao motor) | ✅ | `AutomationSection`, `planner.ts` |
| 85 | Modo econômico (só reduz visual: gráficos com 60 pontos) | ✅ | `reportView.ts` |
| 86–87 | Desempenho e responsividade (Web Worker > 30 dias, pontos de controle) | ✅ | `services/time/advanceRunner.ts` |
| 88–91 | Arquitetura, modelos de dados, segurança/consistência, versionamento | ✅ | `timeSchemas.ts`, `campaignMigrations.ts` |
| 92–99 | Testes de calendário, rotinas, conflitos, recuperação, acontecimentos, avanço, equivalência, persistência | ✅ | 15 arquivos `time*.test.ts(x)` — 230 testes |
| 100–105 | Cenários de aceitação (Hogwarts, projetos, abandono, crítica, férias, 100 anos) | ✅ | `timeAcceptance.test.ts` |
| 106 | Benchmarks com ambiente, tempos, contagens, tamanho e memória | ✅ | `npm run bench:time`; `docs/BALANCING.md` |
| 107 | Limites desta etapa respeitados (sem NPCs autônomos, sem IA, sem envelhecimento biológico) | ✅ | — |
| 108 | Documentação | ✅ | este arquivo e os listados no relatório |
| 109 | Critérios de conclusão | ✅ | ver seção abaixo |
| 110 | Relatório final em 16 pontos | ✅ | entregue na conversa |
| 111 | Ponto de retomada registrado | ✅ | abaixo |

## Critérios de conclusão (§109)

Relógio, calendário, idade, agenda, rotinas, recorrências, pausa/retomada, abandono definitivo,
projetos, conflitos, sono/alimentação/recuperação, integração com a progressão, avanços curtos
e longos, interrupções, cancelamento, equivalência, relatórios, histórico agregado, persistência
e interface: todos implementados e cobertos por testes automatizados (476 testes no total, 0
falhas), lint e build sem erros, auditoria de contraste em Chromium sem problemas (ver
`docs/TESTS.md`).

## Limitações conhecidas

- NPCs, níveis de simulação intermediário/agregado e atividades compartilhadas com papéis e
  resultados individuais: só contratos (etapa 9).
- Transportes mágicos: catálogo com requisitos, sem uso (etapas 14 e 17).
- Pré-requisitos, objetivo e resultado esperado das fases de método escritos em texto livre são
  registro; o motor verifica a ordem das fases e os requisitos da atividade, não condições em
  texto. Não há comando para apagar métodos (são mantidos com o histórico de resultados) nem para
  pausar uma sequência inteira de uma vez (cada fase é uma rotina controlável).
- Aulas completas, disciplinas e professores: etapa 10 (aqui só tempo + estudo orientado).
- Sem envelhecimento biológico (etapa 19); a idade é cronológica.
- Testado apenas em Chromium (desktop e larguras de 360 a 1440 px); Firefox, Safari, leitores de
  tela reais e aparelhos fracos físicos não foram verificados.

## Ponto de retomada (§111)

Etapa 4 concluída na versão 0.4.0. Não há trabalho interrompido. A próxima etapa (05 —
Salvamento, memória persistente e histórico) **só começa com autorização explícita do usuário**.
