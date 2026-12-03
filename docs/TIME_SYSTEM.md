# Sistema temporal (etapa 4, regras temporais 0.4.0)

Referência técnica do relógio do mundo, do calendário, das rotinas e do avanço do tempo.
Fonte única dos parâmetros: `src/data/rules/timeRules.ts` (`TIME_RULES_VERSION = '0.4.0'`).
Contratos validados: `src/services/validation/timeSchemas.ts` (`TIME_SCHEMA_VERSION = 1`).
Regras de jogo em linguagem de jogador: `docs/GAME_RULES.md`; parâmetros e medições:
`docs/BALANCING.md`; testes executados: `docs/TESTS.md`.

## 1. Representação temporal

| Item | Regra |
|---|---|
| Unidade | **minuto do mundo**: inteiro ≥ 0, minutos desde 0001-01-01 00:00 (dia 0) |
| Faixa | anos 1–9999 (≈ 5,26 × 10⁹ minutos, exatos em números do JavaScript) |
| Fonte de verdade | `campaign.state.time.clock.now`. `world.currentDate` é **derivado** (dia do relógio) e mantido em sincronia para os sistemas da etapa 3 |
| Origem | `clock.origin` = instante em que o relógio da campanha nasceu (início ou migração) |
| Validação | `worldMinuteSchema`: inteiro dentro do calendário suportado; NaN, Infinity, negativos e frações são recusados |
| Relógio real | nunca usado. Nada depende do fuso do dispositivo, de `Date.now()` ou de timers |
| Datas | `WorldDate {year, month, day}`, `WorldDateTime` (+ hora e minuto); conversão em `engine/time/calendar.ts` |

Durações (`engine/time/duration.ts`): minuto, hora, dia e semana são minutos fixos; mês, ano,
década e século usam o calendário (1 mês depois de 31/jan = 28 ou 29/fev — `clamp-to-last-day`).
Durações negativas, zero e não inteiras são recusadas pelo esquema do pedido.

## 2. Calendário

- **Gregoriano proléptico** em todas as épocas (convenção interna): datas anteriores à adoção
  histórica usam a mesma aritmética. Não é reconstrução histórica.
- Anos bissextos (divisível por 4, exceto séculos não divisíveis por 400), dias por mês, dia da
  semana (0 = domingo), dia do ano, semana e conversões nos dois sentidos — `calendar.ts`.
- **Idade** (`age.ts`): sempre calculada a partir da data de nascimento e do relógio; nunca
  armazenada. Nascido em 29/fev faz aniversário em 28/fev nos anos comuns (`leapBirthdayPolicy`).
  Aniversários são acontecimentos **virtuais** da fila (não gravados).
- **Estações** (`seasons.ts`): meteorológicas por meses inteiros; hemisfério norte primavera
  mar–mai, verão jun–ago, outono set–nov, inverno dez–fev; hemisfério sul invertido. Região pelo
  país da criação; zona tropical sinalizada (sem simulação climática). Simplificação: o Brasil
  inteiro é hemisfério sul/tropical.
- **Períodos do dia** (`dayPeriods.ts`): madrugada 0h, manhã 6h, meio-dia 12h, tarde 13h,
  anoitecer 18h, noite 20h. São rótulos de contexto; nunca substituem o horário exato.
- **Calendário acadêmico** (`academic.ts`): um calendário por ano letivo, gerado por modelo e
  ajustável por campanha (`academicOverrides`). Cada período declara sua natureza:

| Período (Hogwarts) | Datas | Natureza |
|---|---|---|
| Início (Expresso) | 1º/set | `canon` |
| 1º período | 2/set – 20/dez | `estimated` |
| Natal | 21/dez – 5/jan | `estimated` |
| 2º período | 6/jan – véspera da Páscoa | `estimated` |
| Páscoa | sábado 9 dias antes do domingo de Páscoa – segunda seguinte | `estimated` (âncora real; duração de design) |
| 3º período | após a Páscoa – 30/jun | `estimated` |
| Exames / NOMs (5º) / NIEMs (7º) | 1–14/jun | `estimated` |
| Encerramento | 30/jun | `design` |
| Férias de verão | 1º/jul – 31/ago | `design` |

  Outras escolas usam um modelo genérico marcado como `design` (calendários próprios: etapa 10).
  Ajustes da campanha não podem alterar datas `canon`, inverter início/fim, sair do ano letivo,
  duplicar ou remover períodos canônicos (validação em `commands.ts`/`academic.ts`); restaurar
  remove o ajuste. Ano letivo padrão da interface: mês ≥ 7 → o ano que começa naquele setembro.

## 3. Recorrências

Ocorrências **nunca são pré-geradas**: `engine/scheduler/recurrence.ts` decide, para um dia, se
uma definição ocorre (`occurrenceOn`). Consultas futuras são limitadas
(`maxOccurrencesPerQuery` 2 000; `nextOccurrences` até 400 dias).

| Padrão | Regra |
|---|---|
| `daily` | todos os dias |
| `weekdays` | dias da semana escolhidos (dias úteis = 1–5, fim de semana = 0 e 6) |
| `weekly` | dia da semana + intervalo em semanas (1 semanal, 2 quinzenal…) a partir da semana de início |
| `monthly` | dia do mês; em meses curtos, o último dia válido (31 → 30/28/29) |
| `yearly` | mês e dia; 29/fev em ano comum → 28/fev (mesma regra do aniversário) |
| `interval` | a cada N dias desde o dia de início |
| `cycle` | ciclo de N dias (2–120) contado do dia de início; ocorre nos dias escolhidos do ciclo (usado pelas sequências de método, §32) |
| `when-free` | flexível que só ocupa sobras do dia (nunca desloca outra atividade) |

Filtros: acadêmico (`any`, `term`, `holiday` — exames contam como período letivo), estações
(vazio = todas), `startAt`/`endAt`, estado (só `active` e `blocked` geram ocorrências; pausada,
suspensa, concluída e abandonada nunca). **Variantes** substituem duração, horário e intensidade
ou cancelam a ocorrência por contexto, na ordem recuperação > viagem > férias/período letivo >
fim de semana.

## 4. Planejamento e conflitos

`engine/scheduler/planner.ts` monta o plano de **um** dia (puro e determinístico) com rotinas,
compromissos, necessidades básicas e deslocamentos:

1. Ordem de posicionamento: prioridade (obrigatória 6 · muito alta 5 · alta 4 · normal 3 ·
   baixa 2 · opcional 1) → fixas antes de flexíveis → horário → identificador.
2. Fixas ocupam o horário exato; flexíveis procuram espaço na janela (preferido primeiro),
   respeitando a duração mínima útil e, se autorizadas, divisão em partes.
3. Conflito com algo já posicionado segue a política da rotina: **reagendar** (outra posição na
   janela), **encurtar** (fixas: mínimo 25 % da duração e ≥ 15 min; flexíveis: mínima útil),
   **pular** (registrada como perdida) ou **perguntar** (fica aguardando o jogador).
4. **Multitarefa** só entre atividades compatíveis (nunca com sono; atenção total exclusiva;
   soma física ≤ 2 e mágica ≤ 1): a secundária rende 40 % e **não cria tempo extra** — a
   anfitriã cede a parte correspondente; cada minuto é contado uma única vez.
5. Condições (energia mínima, fadiga máxima, sem ferimento grave, local, recurso, conhecimento,
   mentor, fase acadêmica) seguem `onConditionFail`: adiar, reduzir, substituir, bloquear
   (retomada automática), suspender ou perguntar. Requisitos de local/recurso consideram o local
   do dia (casa: cama, cozinha, livros, espaço aberto, família; Hogwarts; Beco Diagonal;
   Hogsmeade; King's Cross).
6. Adaptação local transparente (sem IA): com fadiga ≥ 60 reduz a intensidade; com ≥ 85
   descansa no lugar; atividade substituta quando falta recurso. A adaptação fica registrada no
   segmento e no relatório.
7. Lacunas viram **tempo livre** (descanso acordado). Sobrecarga (> 12 h exigentes) gera aviso.
8. Ocorrências não posicionadas ficam em `unplaced` com o motivo: perdida, bloqueada,
   reagendada, aguardando o jogador ou "não hoje".

O plano é guardado em cache (`dayPlan`, invalidado por `planVersion`) para que avançar em
pedaços ou de uma vez produza o mesmo dia.

## 5. Processamento de acontecimentos

Fila em `engine/time/events.ts`:

- **Persistidos** (`state.events`): tipo, título e título público, instante, local, participantes,
  prioridade de desempate (−100…100), relevância (rotina < informativo < relevante < importante
  < crítico), pré-requisitos, dependências, visibilidade, modo de interrupção (`never`, `policy`,
  `always`), prazo de expiração e efeito estruturado (nenhum, decisão, bandeiras).
- **Virtuais** (nunca gravados): aniversários e marcos do calendário acadêmico, derivados sob
  demanda para o intervalo consultado.
- **Ordem no mesmo instante:** expirações → término de atividades → acontecimentos programados →
  início de atividades. Entre acontecimentos simultâneos: dependências primeiro → prioridade
  (maior primeiro) → identificador.
- **Dependências:** dependência programada → o evento espera por ela (nunca ocorre antes);
  dependência aguardando decisão → espera o prazo da decisão ou nova verificação diária
  (1 440 min); dependência cancelada, expirada ou inexistente → o evento é cancelado com motivo.
  Ciclos são recusados na criação (`findDependencyCycle`).
- **Pré-requisitos** (personagem vivo, evento ocorreu/não ocorreu, bandeira, conhecimento): se
  falharem no instante, o evento é cancelado e registrado (sem spoiler quando oculto).
- **Visibilidade:** `hidden` e `admin` nunca aparecem ao jogador; `partial` mostra só o título
  público; `public`/`known` mostram o título.
- **Decisões:** um evento com efeito `decision` vira `awaiting-decision` e cria uma
  `PendingDecision`. Decisões obrigatórias sempre interrompem e bloqueiam novos avanços e
  treinos/descansos diretos; opções irreversíveis pedem confirmação. Com prazo, a decisão expira
  ("Prazo encerrado sem escolha", registrado). Efeitos são dados (bandeiras e nota), nunca código.

## 6. Avanço do tempo e interrupções

`engine/time/advance.ts`. Alvos: duração (minuto…século), até uma data/hora, próximo período do
dia, amanhã (início do dia seguinte), próximo acontecimento, próxima atividade, próximo
compromisso, próximo objetivo (limite de anos) e próximo acontecimento importante. Limite: 200
anos por pedido. `keepRoutines: false` ("manter rotinas" desligado) faz o planejador ignorar as
rotinas não básicas durante aquele avanço (o plano do dia registra o motivo); necessidades
básicas e compromissos continuam.

**Janelas orientadas a eventos.** O relógio só anda processando. Cada janela vai do instante
atual até o próximo ponto relevante: fim do dia, alvo, acontecimento, expiração de decisão,
compromisso que pede confirmação ou tem interrupção relevante, ou a sessão que completa um
objetivo de horas/estágio de projeto (parada no minuto exato). Os segmentos do plano que terminam
até o fim da janela são aplicados num único comando `time-block`; segmentos em andamento ficam
em `pendingSegments` e são aplicados inteiros ao terminar. Por isso 96 avanços de 15 min e um
avanço de 1 dia produzem o mesmo resultado quando nada muda no meio (testado).

**Fechamento do dia** (meia-noite): estatísticas de rotinas, dívida de sono (avaliada a cada
despertar), alimentação, modificadores de necessidade, resumo diário, amostra mensal de atributos
e verificação de objetivos.

**Políticas** mudam apenas *quando parar* e o detalhe do relatório — a mecânica é idêntica:

| Política | Para em | Relatório |
|---|---|---|
| Detalhada | relevante ou acima | por dia |
| Equilibrada (padrão) | importante ou acima | por semana |
| Acelerada | crítico | por mês |
| Personalizada | categorias marcadas (acontecimentos, riscos, projetos, rank, aniversários, compromissos, objetivos) com relevância ≥ relevante | — |

Críticos sempre interrompem (não configurável). **Acontecimentos secretos** (`hidden`/`admin`)
nunca revelam título nem identificador: um oculto não crítico acontece sem parar e sem aviso ao
jogador; um oculto crítico para com o motivo genérico "Acontecimento inesperado" (ou o texto da
decisão, se houver), sem `eventId` (`SECRET_EVENT_REASON`). Modo `never` nunca para (exceto crítico);
`always` sempre para. "Até o próximo objetivo/importante" **concluem** o avanço quando o alvo
acontece (não é interrupção), salvo crítico ou decisão aberta.

**Interrupção** (§42): registra instante, categoria, motivo, evento/decisão e relevância;
preserva o destino original (`advance.target`) e o tempo processado (`processedUntil`); entra na
linha do tempo. **Retomada** (`continueAdvance`) usa uma regra única, `continueBlockReason`
(`engine/time/current.ts`), compartilhada por motor, painel e prévia:

1. não há avanço interrompido → bloqueado;
2. interrupção marcada como não continuável (somente **erro**) → bloqueado;
3. há decisão obrigatória aberta → bloqueado com o texto da decisão;
4. o relógio já está no destino → bloqueado;
5. caso contrário → pode continuar.

Interrupções por decisão e por paradas de política são gravadas como continuáveis; a decisão
aberta é verificada no estado atual (antes, um campo gravado no momento da parada ficava
desatualizado depois que o jogador decidia — corrigido nesta etapa). Um novo avanço substitui um
interrompido (o relatório parcial é preservado). Navegador fechado durante um avanço: ao reabrir,
`recoverAfterReload` converte "em execução" em interrompido (`browser-closed`, continuável) a
partir do último ponto de controle salvo.

**Cancelamento** (§54): pedido a qualquer momento; atendido no próximo ponto seguro (fim de um
passo). Todo o tempo processado até ali é preservado; nada é desfeito.

## 7. Transações

- **Comandos temporais** (`engine/time/commands.ts`, `executeTimeCommand`): validação por esquema,
  limites, referências existentes, ciclos de dependência, transições de estado permitidas,
  idempotência por `operationId` (`processed`, últimos 300) e textos como dados puros. Comandos:
  `query-time`, `create-routine`, `update-routine`, `set-routine-status`, `reactivate-routine`,
  `apply-template`, `add-routines`, `create-method-sequence`, `create-appointment`,
  `set-appointment-status`, `update-appointment`, `create-project`, `set-project-status`,
  `link-project`, `schedule-event`, `cancel-event`, `resolve-decision`, `set-automation`,
  `set-profile`, `set-academic-calendar`.
  - `update-appointment` edita só compromissos **futuros e em aberto** (planejado, confirmado,
    adiado ou bloqueado; recusa encerrados, já iniciados e horários no passado). Mantém
    identificador, personagem e origem; versão +1. Confirmado com horário alterado volta a
    "planejado" ("Horário alterado: confirme novamente"); adiado/bloqueado volta a planejado.
  - `create-method-sequence` cria, tudo ou nada, uma rotina por fase de um método (ver §8).
  A IA futura só pode usar `AI_ALLOWED_TIME_COMMANDS` = `query-time`, `create-appointment`,
  `schedule-event`; nenhum comando temporal altera atributos.
- **Efeitos mecânicos** só nascem do comando `time-block` executado por `executeCommand` (motor
  da etapa 3): validação, idempotência (`tb-<seq>-…`), estado resultante validado, falha sem
  efeito. O passo do avanço confirma o bloco antes de mover o relógio (`processedUntil` nunca
  passa do que foi aplicado).
- **Store** (`stores/campaignStore.ts`): `dispatchTime` (comandos), `advanceTime`,
  `continueAdvance`, `cancelAdvance`. Um avanço por vez; comandos recusados durante um avanço;
  pontos de controle salvos no máximo a cada 1 s e no fim; falha ao salvar preserva o estado
  anterior. Treino/descanso diretos (`dispatch` com `train`/`rest`) **consomem tempo do mundo**
  (`occupyNow`) e são recusados se o personagem estiver ocupado ou houver decisão obrigatória.
- **Execução** (`services/time/advanceRunner.ts` + `advanceLoop.ts`): o mesmo laço
  `driveAdvance` roda no Web Worker (avanços > 30 dias) ou na thread principal (com pausas entre
  passos; contingência automática se o worker falhar, a partir do último ponto de controle).
  Cada passo processa até 14 dias de jogo (`yieldEveryDays`) e emite um ponto de controle.

## 8. Integração com a progressão (etapa 3)

`engine/time/apply.ts` traduz cada segmento para as funções puras já existentes:

| Tipo no catálogo temporal | Efeito no motor |
|---|---|
| `train` (estudo, aula, exame, prática de feitiços, precisão, canalização, meditação, concentração, físico, voo, duelo, reflexão, ensino, pesquisa, conversa) | `applyTraining` com intensidade, qualidade, orientação, recursos, ambiente, método e assunto da rotina/compromisso; falha de treino vira descanso acordado com motivo |
| `sleep` (sono, cochilo) | `recover` (sono) + consolidação de sono + passagem do tempo |
| `rest` (descanso, tempo livre, lazer, família, contemplação; caminhada = recuperação ativa) | `recover` + consolidação de descanso (exceto recuperação ativa) |
| `consolidate` (revisão, revisão espaçada) | `consolidate` + passagem do tempo |
| `meal` | descanso adequado durante a refeição |
| `time` (higiene, viagem, trabalho, projeto, cuidados com equipamento) | só a passagem do tempo (expiração de modificadores, decaimento do pendente) |
| `none` (treino/descanso direto) | efeito já aplicado pelo comando direto |

**Métodos de treino (§32).** O comando mecânico `define-method` (só jogador; nunca IA) cria ou
atualiza um método da etapa 3 em `state.mechanics.methods` (máx. 20; atualizar preserva os
resultados observados). Uma rotina de treino pode levar `training.methodId`; cada sessão passa o
método ao `applyTraining`, que o avalia pelas **etapas reais** (`evaluateMethod`: bônus pequenos
por etapa, revisão espaçada, penalidade sem execução, fator limitado a 0,90–1,15) — nunca pelo
nome — e registra o ganho por hora observado. Uma **sequência de método**
(`engine/time/methodSequence.ts`) distribui as fases (observação, estudo teórico, orientação,
execução, análise, correção, otimização, consolidação; até 12) em dias consecutivos de um ciclo
(`cycle`): fase *k* ocupa `sessões_k` dias a partir do fim da fase anterior, seguidos de 0–6 dias
de pausa; o ciclo recomeça (ou termina, em "uma passagem"). Cada fase é uma rotina comum com
`sequence` (método, etapa, posição, sessões, objetivo, pré-requisitos, resultado esperado e
repetição "a cada ciclo" ou "só no primeiro ciclo"). Uma fase por dia — nunca todas de uma vez.
A ordem das fases e os requisitos da atividade são verificados pelo motor; pré-requisitos e
resultado esperado escritos em texto livre são registro, não condição mecânica. Método apagado ou
inexistente na execução: a sessão é registrada como não realizada (`unknown-method`), sem efeito.

Qualidade do sono: boa com cama no local, ruim sem cama; outros descansos: adequada; a
alimentação rebaixa a qualidade (subalimentado −1 nível, fome −2).
Fechamento do dia aplica modificadores renovados diariamente: dívida de sono (aprendizado ×0,95 /
×0,85 / ×0,7 a partir de 4 / 12 / 24 h e fadiga mental/física por hora de dívida) e alimentação
(×0,95 / ×0,8). Modificadores temporários expiram pela passagem do tempo de jogo, nunca pelo
relógio real.

## 9. Blocos agrupados (períodos longos)

`tryBatch` em `advance.ts`, a partir da meia-noite e só quando faltam ≥ 2 semanas:

1. Horizonte = menor entre o alvo, 13 semanas, o próximo acontecimento/expiração e o próximo
   compromisso (a data-limite fica **fora** do bloco e é processada em detalhe).
2. Assinatura de cada dia (local, local anterior, fase acadêmica, dia da semana, estação se houver
   rotina sazonal, idade, ocorrências com variante, início e duração). Conta quantas semanas
   seguidas repetem a primeira (W).
3. Processa a semana representativa **de verdade** em rascunho (mesmas funções). Se algum dia
   gerar aviso relevante ou erro, registra só os dias anteriores e o dia do aviso segue em
   detalhe.
4. Limita W por: mudança relativa máxima de 0,5 % de qualquer atributo por bloco
   (`batchTolerance`); necessidades estacionárias (dívida de sono ±30 min, alimentação
   inalterada); nenhum estado transitório (ferimento ou modificador temporário não-necessidade);
   objetivos de horas e estágios de projeto nunca atravessados; mudança de rank nunca dentro do
   bloco (busca binária pelo maior W sem mudança).
5. Com W ≥ 2: um único `time-block` com `repeatWeeks = W` (extrapolação pela curva exata da etapa
   3, `extrapolate`) e extensão proporcional de estatísticas, relatórios e resumos. Senão, os dias
   processados viram um bloco real (nenhum trabalho é descartado).

Equivalência documentada: diferença relativa ≤ 1 % (`equivalenceTolerance`) entre avanço em
blocos e avanço dia a dia; medido nos testes de equivalência (ver `docs/TESTS.md`).

## 10. Agregação e histórico

`engine/time/ledger.ts` — tudo a partir de dados reais do motor:

| Estrutura | Regra | Limite |
|---|---|---|
| Linha do tempo | entradas iguais consecutivas (não marcos) viram uma com contagem e intervalo; ao exceder, remove a mais antiga que não seja marco | 400 |
| Resumos | dia → mês (mais de 62 dias) → ano (mais de 120 meses); anos antigos fundidos dois a dois; totais nunca se perdem | 240 (+120 de folga no esquema) |
| Séries mensais | 1 ponto por mês (12 atributos inteiros); acima do limite, pontos antigos rareados 1 a cada 2 (os 240 recentes intactos) | 1 200 |
| Relatórios | por avanço: atributos início/fim, contribuição por atividade (ganho real), minutos por categoria, rotinas, projetos, rank, energia/fadiga, consolidação, acontecimentos, perdas, reagendamentos, adaptações, decisões, blocos e semanas agrupadas | 30 |
| Idempotência | `processed` guarda os últimos operationIds | 300 |

Ocorrências individuais de rotinas nunca são armazenadas: só contadores (`stats`) e notas
(máx. 20). O gráfico do histórico rareia a série para no máximo ~240 pontos (60 no modo
econômico) — 100 anos de amostras mensais (746 pontos guardados) viram 188 no gráfico.

## 11. Limites técnicos

| Limite | Valor |
|---|---|
| Anos suportados | 1–9999 |
| Avanço por pedido | 200 anos (confirmação acima de 30 dias) |
| Rotinas / compromissos / projetos / acontecimentos | 120 / 400 / 200 / 600 por campanha |
| Estágios por projeto | 24 |
| Decisões guardadas | 50 |
| Segmentos pendentes | 40 |
| Horários | exatos ao minuto; durações de rotinas/compromissos ≥ 5 min |
| Ciclo de sequência | 2–120 dias; 12 fases; 1–14 sessões por fase; pausa 0–6 dias |
| Métodos de treino | 20 por personagem |
| Passo do avanço | 14 dias de jogo por ponto de controle |
| Bloco agrupado | 13 semanas, 0,5 % de mudança por bloco |
| Personagens com perfil temporal | 50 (hoje só o protagonista) |

Tempos medidos estão em `docs/BALANCING.md` §Etapa 4 e `docs/TESTS.md`.

## 12. Integrações futuras (contratos já preparados)

| Etapa | Preparado nesta etapa |
|---|---|
| 5 Salvamento | `schemaVersion`/`rulesVersion` no estado temporal; migração encadeada v2 → v3 com cópia de segurança; histórico agregado e limitado |
| 6 Mestre narrativo | `AI_ALLOWED_TIME_COMMANDS`, decisões estruturadas, relatórios como fonte de narrativa, origem `ai` registrada |
| 7–8 Lore e linha do tempo | acontecimentos `historical` com dependências, pré-requisitos, visibilidade e bandeiras do mundo |
| 9 NPCs | `profiles[]` com `simulationLevel` (detalhado/intermediário/agregado), participantes em compromissos e eventos |
| 10 Hogwarts | calendário acadêmico por ano, NOMs/NIEMs, local do período letivo, aulas como atividade `class` |
| 11 Treinamento/grimório | métodos e assunto por rotina; objetivos por atributo/conhecimento |
| 14 e 17 Transportes | vassoura, Flu, Chave de Portal, aparatação e outros registrados como não implementados, com requisitos |
| 16 Economia | custos de transporte e projetos `business` |
| 18–19 Família e envelhecimento | `longevity` no perfil, sono por idade, envelhecimento biológico ainda ausente |

## 13. Automação da campanha

`state.time.automation` (Configurações → Automação). Desligar uma opção nunca muda regras, só
decisões automáticas do planejador:

| Opção | Efeito real |
|---|---|
| Executar rotinas | desligada, nenhuma rotina não básica entra no plano (motivo registrado) |
| Reagendar flexíveis | desligada, rotinas e compromissos ficam no horário preferido (sem procurar outra posição) |
| Priorizar descanso | sono extra para pagar dívida de sono; com fadiga ≥ 85 o treino vira descanso |
| Ajustar intensidade | com fadiga ≥ 60 o treino desce um nível de intensidade |
| Consolidar conhecimentos | revisão automática de 30 min na primeira lacuna livre entre 8h e 21h quando há esforço pendente (segmento de origem `automation`; uma por dia; nunca desloca nada) — `AutomationRules.autoReview` |
| Comparecer às aulas | desligada, aulas pedem confirmação e não são executadas sozinhas |

Paradas padrão (`stopOn`) e política padrão também ficam aqui; cada avanço pode mudá-las.

## 14. Apresentação (somente leitura)

Toda a apresentação vive em `engine/time/presentation/*` (componentes nunca calculam regras) e
nunca altera estado nem avança o relógio:

- **Agenda:** visão anual (`yearView`: 12 meses, fases escolares em faixas de dias, dias
  marcados, contagens), mensal (`monthView`), semanal (`weekView`: domingo a sábado, filtro,
  conflitos), diária (`dayAgendaView`) e lista de compromissos. Hoje = plano real; dias futuros =
  previsão com o estado atual; dias passados = só registros. Ocultos e administrativos nunca
  aparecem. Navegação limitada aos anos 1–9999 (sem meses além do calendário).
- **Rotinas:** próxima ocorrência, duplicar, histórico; **métodos** (`methodsView`): lista com o
  efeito avaliado pelo motor, editor, sequência com resumo do ciclo.
- **Prévia do avanço** (`previewAdvance`): destino, duração, **planejamento** (rotinas ativas,
  compromissos e projetos no período, interrupções conhecidas e as três primeiras) e
  **estimativa** de horas por grupo (plano real de hoje + amostra de até 42 dias planejados
  espalhados pelo período, escalada) — separadas do **resultado confirmado**, que só existe no
  relatório. Nenhum acontecimento oculto entra na prévia.
- **Progresso** (`advanceProgressView`): início, destino (ou "no máximo até"), data processada,
  percentual **do tempo do mundo** (não é estimativa de tempo real) e estado (processando /
  cancelando no próximo ponto seguro).
- **Interrupção** (`advanceStatusView`): motivo, tempo avançado e tempo restante até o destino,
  relatório parcial e atalhos (continuar, decidir, alterar rotinas).
- **Relatórios e histórico:** relatório do avanço, relatório de desenvolvimento por período,
  gráficos de tempo, cumprimento de rotinas e evolução (séries reais rareadas).

