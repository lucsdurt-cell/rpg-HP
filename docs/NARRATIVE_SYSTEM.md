# Sistema narrativo (etapa 6)

O mestre narrativo transforma o estado confirmado da campanha em cenas jogáveis e devolve ao motor
as tentativas do jogador. **Ele nunca decide resultados**: os testes, o tempo e a memória são
resolvidos pelos motores das etapas 3, 4 e 5; a narração só descreve o que já foi confirmado.

## Peças e onde moram

| Peça | Arquivo | Papel |
|---|---|---|
| Esquemas | `services/validation/narrativeSchemas.ts` | Estado narrativo, cena, escolha, intenção, resultado, narração, capítulo (versão própria `NARRATIVE_SCHEMA_VERSION`). |
| Regras | `data/rules/narrativeRules.ts` | Testes de capacidade, quantidade de escolhas, durações, janelas, limites de IA. |
| Catálogo de ações | `data/narrative/actionCatalog.ts` | ~50 ações com resolução (`check`, `automatic`, `time-activity`, `memory`, `scene`, `unsupported`…). |
| Lugares e cenários | `data/narrative/places.ts` | Lugares genéricos originais, aberturas por cenário inicial, NPCs genéricos. |
| Textos | `data/narrative/outcomeTexts.ts`, `reactions.ts` | Frases do narrador local e falas de reação (neutras em gênero). |
| Sujeito | `engine/narrative/subject.ts` | Dados do protagonista e do mundo usados pela narrativa (nada inventado). |
| Cenas e capítulos | `scenes.ts`, `chapters.ts`, `arcs.ts`, `state.ts` | Abrir/fechar cenas, corpo do capítulo, conclusão com registro na memória. |
| Escolhas | `choiceGenerator.ts` | 6–12 escolhas com abordagens diferentes (ver CHOICE_SYSTEM.md). |
| Interpretação | `interpreter.ts` | Texto livre → passos estruturados (ver ACTION_RESOLUTION.md). |
| Validação e resolução | `validator.ts`, `resolver.ts`, `mechanics/abilityCheck.ts` | Pré-requisitos, dificuldade, teste pelo motor. |
| Reações e consequências | `dialogue.ts`, `consequences.ts` | Quem reage, como, e o que fica registrado. |
| Narração local | `narrator.ts`, `report.ts` | Texto curto + relatório mecânico com diferenças reais. |
| Turno | `turn.ts` | Orquestra o ciclo completo e devolve campanha nova + registros de memória. |
| Apresentação | `presentation.ts` | View model da página História. |
| IA (opcional) | `aiContext.ts`, `consistency.ts`, `services/narrative/*` | Ver AI_INTEGRATION.md e NARRATIVE_CONSISTENCY.md. |
| Interface | `pages/campaign/story/*`, `pages/settings/*Section.tsx` | Exibe e dispara intenções; nenhuma regra. |

## Estado e compatibilidade

- `campaign.state.narrative` é **opcional**. Campanhas das etapas 2–5 continuam válidas sem migração;
  o campo aparece quando o jogador clica em "Começar a história".
- O estado guarda a cena atual (até 40 interações), resumos das 30 últimas cenas, cabeçalhos dos 20
  últimos capítulos, o corpo do capítulo em andamento (até 400 linhas) e os 300 últimos ids de ações
  processadas. Capítulos concluídos vão para a memória: registro `chapter` + texto integral em `bodies`.
- Recarregar a página **nunca** cria cena: a cena atual é lida do estado salvo.

## Ciclo de um turno (`runTurn`)

1. Recusa ids já processados (reenvio = nada duplicado) e revisões antigas da cena.
2. Interpreta: escolha → intenção estruturada; texto → interpretação local (ou proposta de um provedor, validada).
3. Pedidos ao mestre (`master`) não passam o tempo nem viram ação no mundo.
4. Cada passo: condição → validação (presença, ocupação, decisão obrigatória, exaustão) → resolução
   pelo motor (`narrative-resolve`, `executeMemoryCommand`, `executeTimeCommand`) → tempo gasto pelo
   motor temporal (`occupyWith`, efeitos pelo `time-block`) → relatório → reações → consequências.
5. Narração local; decisão e consequências futuras viram memória quando relevantes (proporcionalidade).
6. Corpo do capítulo, próximas escolhas, `lastOutcome`, contadores.
7. Avanços longos ("avançar dois dias") voltam como pedido ao motor temporal; depois abre-se uma cena
   de transição com o relatório real.

A loja (`useCampaignStore.narrate`) grava estado + registros de memória **na mesma transação**, com o
id da ação como `operationId`.

## Limites desta etapa

Sem combate, feitiços, poções, quadribol, comércio ou transformações mecânicas: essas ações são
narradas como tentativa com aviso da etapa futura. Iniciativas espontâneas de NPCs, eventos dramáticos
e arcos novos dependem das etapas 8 e 9.

## Etapa 7.2 — passagens e capítulos

Além do turno (`runTurn`), a História tem a **passagem** (`continuePassage`): encadeia acontecimentos
de `data/narrative/storyBeats.ts` até um ponto de decisão. Estado novo em `state.narrative`
(versão 2): `flags`, `recentBeats`, `reading` (leitura do capítulo), `scene.beatId` e
`pendingDecision.kind/beatId`. Modo `chapters` (padrão) ou `turns`. Detalhes em
`CHAPTER_BASED_NARRATIVE.md`, `MEANINGFUL_DECISIONS.md`, `NARRATIVE_PACING.md`.

## Etapa 8 — história do mundo na narrativa

- `continuePassage` sincroniza a história a cada passo. Entre acontecimentos do cotidiano (nunca
  antes da chegada e da Seleção), conta até 2 notícias entregues por continuação como cenas curtas
  (memória `historical`) e oferece no máximo uma oportunidade histórica como ponto de decisão
  `historical` (sempre para a história, mesmo com "parar em decisões" desligado).
- `runTurn`: escolher "agir" resolve o teste pelo motor e aplica a intervenção na linha temporal;
  "deixar para lá" ou uma ação livre registram a oportunidade como recusada.
- O narrador com IA recebe `historia_da_campanha` (só registros conhecidos e não secretos) em
  `dados_nao_confiaveis`.

## Etapa 9 — vida social na narrativa

- Iniciativas de NPCs (hoje: convite, pedido de ajuda e cobrança; o formato já aceita conversa a sós,
  convite para grupo e momento romântico)
  viram cenas com decisão `social` de duas opções (aceitar/recusar), sem duração e sem rótulo de
  certo ou errado; a reação vem do NPC pelo comando social. Ação livre durante essa decisão conta
  como recusa educada.
- Ações da cena com alvo `npc:<slug>` (conversar, ajudar, provocar, pedir desculpas, desafiar…) mudam
  a relação pelo comando social (`applySceneSocial`). Sem alvo, nada muda.
- O narrador com IA recebe `relacoes_percebidas`: categoria, tom, humor visível e o que a pessoa
  fazia — nunca números, segredos ou memórias privadas.
- Falas de NPCs são compostas por `composeLine` (ver `docs/DIALOGUE_SYSTEM.md`).

## Etapa 10 — escola na narrativa

- Cenas de aula usam a disciplina, a sala e o professor reais da grade (`schoolClassFor`) e passam o
  tempo pelas rotinas: a aula narrada é a mesma registrada na frequência. Sem aula real naquele horário,
  a cena de aula genérica não é usada para quem está matriculado.
- Esperas que cobrem uma aula também passam pelas rotinas (`classDuring`).
- Ações escritas escolares (`engine/school/intent.ts`) são resolvidas pelos motores ou geram pedido de
  esclarecimento; nenhuma concede nota, ponto ou conhecimento por texto.
