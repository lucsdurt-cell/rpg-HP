# Etapa 7.2 — Reformulação do mestre narrativo e do sistema de história

Objetivo: transformar a História em literatura interativa por capítulos. A narrativa passa a ser
o centro da experiência e as mecânicas trabalham nos bastidores, sem perder rigor (motor, tempo e
memória continuam sendo a fonte da verdade). A etapa 8 não foi iniciada.

Progresso por bloco (atualizado ao fim de cada um):

| Bloco | Estado |
|---|---|
| 7.2A Auditoria e arquitetura | ✅ este documento |
| 7.2B Capítulos, cenas e pontos de decisão | ✅ passagens, acontecimentos e pontos de decisão (`passage.ts`, `beats.ts`, `storyBeats.ts`) |
| 7.2C Reformulação das escolhas | ✅ escolhas numeradas 6–20 (padrão 12), sem duração, decisões fixas enquanto pendentes |
| 7.2D Integração temporal transparente | ✅ comandos naturais de tempo (`timeCommands.ts`), esperas pelo motor temporal |
| 7.2E Memória e continuidade | ✅ fatos críticos, resumo hierárquico e "não repetir" (`continuity.ts`) |
| 7.2F WebLLM e geração extensa | ✅ passagens reescritas pelo WebLLM cena a cena, streaming limpo e cancelável (sem teste com modelo real) |
| 7.2G Interface literária | ✅ capítulo como livro, modo leitura, preferências de leitura (visual v3) |
| 7.2H Migrações e compatibilidade | ✅ narrativa 1 → 2 e campanha 3 → 4 com migração automática |
| 7.2I Testes e validação | ✅ 22 testes novos (cenário Nico Fieldcamp), auditoria de contraste do modo leitura |
| 7.2J Documentação final | ✅ documentação e versão 0.7.2-alpha.1 |

## 7.2A — Auditoria do sistema atual (v0.7.1-alpha.4)

### Como um turno funciona hoje

`runTurn` (`src/engine/narrative/turn.ts`) executa **uma interação por clique**: interpreta a
escolha ou o texto, valida cada passo, resolve pelo motor (`narrative-resolve`), gasta o tempo da
ação (`occupyWith` → `time-block`), registra decisão/consequência na memória, gera a narração
local (`narrateLocal`) e **recalcula as escolhas da mesma cena**. A IA (proxy ou WebLLM) só
reescreve o texto dessa interação depois de confirmada (`applyAiNarration` → `checkNarration`).

### O que torna a experiência fragmentada

| Problema | Onde está | Efeito |
|---|---|---|
| Uma interação = uma ação pequena | `runTurn`, `interactionsPerScene: 40` | Cada fala, olhar ou deslocamento exige um clique |
| Durações nas escolhas | `choiceGenerator.ts` (`estimatedMinutes`), `ChoiceCard.tsx` (`formatEstimatedTime`), `presentation.ts` | "Conversar — ~15 min" em cada cartão |
| Tempo por ação | `ActionTiming` em `narrativeRules.ts` (fala 5 min, conversa 15, observar 10…) | O jogador administra minutos |
| Narração curta | `narrateLocal` (2–6 blocos), `WEBLLM_BUDGET.outputTokens` 320–760 | Textos de relatório, não de livro |
| Relatório mecânico a cada ação | `mechanicalReport` em todo passo | Números no centro da tela |
| Escolhas de 6–12, máx. 16 | `ChoiceCountRules`, `choiceCount` 3–16 | Abaixo do pedido (padrão 12, máx. 20) |
| Escolhas por letra (A, B, C…) | `choiceLabel` | Pedido: numeração clara |
| Cena só muda por "ir para" / "próxima cena" | `openScene`, `nextScene` | Sem encadeamento automático de acontecimentos |
| "Continue" não existe como comando | `interpreter.ts` | Não há "Próximo" até o próximo ponto relevante |
| Avanço só por duração ("2 semanas", "amanhã") | `advanceRequestFrom` | "Até as férias" / "até o fim do semestre" não são entendidos |
| Capítulo sem número de partes, saga ou datas finais | `chapterHeaderSchema` | Estrutura saga → arco → capítulo incompleta |
| Cada parágrafo é um cartão | `NarrativeBlockRenderer`, `StoryTurn` | Não parece um livro |

### O que é reaproveitado (não será reconstruído)

- **Motor mecânico** (`executeCommand`, `narrative-resolve`): testes, sorteios e ganhos reais.
- **Motor temporal** (`occupyWith`, `advanceTime`, rotinas, projetos, compromissos, interrupções,
  avanços longos determinísticos e canceláveis): passa a ser chamado com a passagem de tempo da
  narrativa, nunca pelo texto.
- **Memória** (`executeMemoryCommand`, `buildNarrativeContext`, recuperação seletiva, resumos):
  continuidade entre capítulos.
- **Cenas, capítulos e arcos** (`scenes.ts`, `chapters.ts`, `arcs.ts`): ganham partes, saga,
  datas e pontos de decisão, sem trocar o formato básico.
- **Gerador de escolhas** (`choiceGenerator.ts`): diversidade, passiva garantida, sem redundância.
  Muda a quantidade, some a duração e a ordem vira numeração.
- **Consistência** (`checkNarration`): continua validando todo texto de IA contra o estado.
- **WebLLM** (`engineClient`, `webllmProvider`, compactação): ganha geração em blocos com
  streaming de texto simples.

### Limites reais do WebLLM (para planejar a 7.2F)

- Janela de contexto dos candidatos: **4096 tokens** (registro em `webllmModels.ts`). Em português,
  ≈ 2,5–3 caracteres por token: 1.500–2.500 palavras (Literário) são ≈ 3.000–5.000 tokens de saída,
  **mais que a janela inteira**. Logo, Literário e Épico só existem com **geração em blocos**: cada
  bloco recebe o plano compacto + o resumo corrido dos blocos anteriores + o fim do último bloco,
  e gera ~400–700 palavras.
- Saída em JSON com gramática (hoje) é ruim para prosa longa. Os blocos literários serão **texto
  simples em streaming**; só o plano e as escolhas usam JSON curto.
- Qwen3 pode emitir `<think>…</think>`. O raciocínio será desligado (`/no_think`) e qualquer tag de
  pensamento é removida antes de exibir.
- Placas com pouca memória de vídeo perdem o dispositivo em gerações longas (visto no teste do
  usuário com o Qwen3 4B). Por isso: blocos curtos, cancelamento seguro, recuperação e
  recomendação de modelos menores. Os níveis de extensão se adaptam ao modelo e ao desempenho medido.

## Arquitetura proposta

**A IA interpreta, propõe e narra. O motor valida, calcula e registra. A memória preserva. A
interface apresenta.** Continua valendo integralmente.

### 1. Passagem (`passage`) em vez de ação isolada

Uma intenção autorizada do jogador vira uma **passagem**: uma sequência validada de
acontecimentos dentro do capítulo, que para no próximo **ponto de decisão**.

```
intenção do jogador
  → interpretação (escolha | texto livre | "Próximo" | pedido de avanço | instrução ao mestre)
  → resolução da ação principal pelo motor (como hoje: testes, memória, idempotência)
  → encadeamento: ações menores implícitas + desenvolvimento da cena + passagem natural de tempo
      (cada acontecimento é uma operação idempotente `id:eN`; tempo só por occupyWith/advance)
  → parada: decisão significativa | evento crítico | compromisso | limite configurado | falha
  → narração da passagem inteira (local por modelos de texto, ou IA em blocos)
  → escolhas ao fim (6–20, numeradas, sem duração)
```

Os acontecimentos do encadeamento vêm de **roteiros de cena** em dados (`data/narrative/beats/*`):
cada roteiro descreve o que acontece naturalmente num lugar/momento (chegada ao castelo, seleção,
banquete, primeira aula, refeições, estudo, fim de semana), quanto tempo do mundo consome, quem
participa e onde há um ponto de decisão. O mestre (local ou IA) só escolhe entre roteiros válidos
para o estado atual; nunca inventa resultados.

### 2. Pontos de decisão

`scene.pendingDecision` (já existe) passa a ser criado pelo encadeamento quando um roteiro marca
decisão significativa (amizade, proposta, duelo, segredo, especialização…). "Próximo" **nunca**
resolve uma decisão pendente; se houver uma, a interface a lembra. Acontecimentos críticos do
motor temporal (compromisso obrigatório, decisão exigida, evento) também param a passagem.

### 3. Tempo transparente

- As escolhas não mostram duração. O tempo de cada acontecimento vem do roteiro ou da ação, e é
  aplicado pelo motor temporal.
- Novos alvos de avanço por linguagem natural: próxima semana, fim de semana, férias, fim do
  semestre/ano letivo, próxima aula/refeição, N dias/semanas/meses/anos, com
  `keepRoutines: true`. Tudo resolvido por `advanceTime` (interrupções e relatório reais).
- "Próximo"/"Continue": avança até o próximo ponto relevante (próximo roteiro ou próximo
  compromisso), sem escolher decisões pendentes.

### 4. Preferências (contratos existentes adaptados, sem duplicar)

`narrativePrefs` ganha, com migração:

| Pedido | Campo |
|---|---|
| narrativeMode: chapter_based | `mode: 'chapters' \| 'turns'` (padrão `chapters`; campanhas antigas também passam a `chapters`, a forma por ação continua disponível) |
| narrativeDetail: literary | `length`: `brief`, `normal`, `immersive`, `literary` (padrão), `epic`, `adaptive` (valores antigos mapeados) |
| narrativePacing: adaptive | `pace` (já existe) |
| choiceCount 12, máx. 20 | `choiceMode`: `compact` 6, `balanced` 10, `wide` 12 (padrão), `extended` 15, `custom` até 20 |
| choiceDiversity: very_high | `variety: 'very-wide'` (já existe) |
| showActionDuration / showPredictedRewards / showSuccessProbability: false | `showDuration`, `showRewards`, `showChance` (falsos; só leitura opcional) |
| automaticMinorActions, automaticNarrativeContinuation, interruptOnMeaningfulDecision, interruptOnCriticalEvent | `autoMinorActions`, `autoContinue`, `stopOnDecision`, `stopOnCritical` (verdadeiros; os dois últimos não podem ser desligados para decisões irreversíveis) |
| mechanicalReports: milestone_based | `reports: 'milestones' \| 'every-turn' \| 'on-request'` |
| dialogueDensity: high | `dialogues: 'many'` |
| narrativeStreaming, readingModeAvailable | `streaming` (prefs); modo leitura é preferência visual (localStorage versionado) |
| memory/canon/npc/provider/paidFallback | já existem em `ProviderConfig`/`WebLlmSettings` |

### 5. Estrutura de capítulos

`chapterHeaderSchema` ganha `part` (partes), `sagaId`, `endAt`, `locations`, `characters`
(existe), `decisions` (existe), `memoryRefs` e `status`. Saga = agrupamento de arcos (por exemplo,
"Primeiro ano em Hogwarts"). Capítulos longos viram várias partes sem quebrar a leitura.

### 6. Memória e continuidade

O contexto do mestre recebe: resumo hierárquico (saga → arco → capítulos anteriores → cenas da
passagem), memórias recuperadas seletivamente (etapa 5, sem segredos não conhecidos), fatos
críticos fixos (mortes, promessas abertas, decisões resolvidas) e a lista do que **não** repetir
(apresentações já feitas, lugares já descritos, conflitos resolvidos).

### 7. WebLLM em blocos

`planChapter` (JSON curto, validado: roteiros escolhidos, presentes, tempo proposto, ponto de
decisão) → blocos de texto simples com streaming (cada bloco com plano + resumo corrido + fim do
anterior) → `checkNarration` por bloco → escolhas (gerador local, ou JSON curto validado). Para em
conclusão natural, ponto de decisão, limite de blocos, cancelamento ou falha. O plano nunca altera
a campanha; só o motor aplica o que o plano propõe, se for válido.

### 8. Interface literária

Texto corrido com parágrafos e diálogos legíveis (sem cartão por parágrafo), largura de leitura
~65–75 caracteres, títulos de capítulo e separadores discretos, escolhas numeradas ao fim,
relatórios recolhidos e só em marcos. Modo leitura imersiva: recolhe as barras, ajusta fonte,
espaçamento e largura, esconde informação mecânica secundária, mantém atalhos para ficha,
calendário e histórico.

### 9. Compatibilidade

Campanha v3 → v4: migra `narrative` (preferências novas com valores equivalentes, cabeçalho de
capítulo com campos novos vazios). Nada é apagado e capítulos concluídos não são reescritos.
Backup automático antes da migração (etapa 5).

## Decisões e limites declarados

- Sem IA, o narrador local escreve passagens mais longas a partir de textos em dados (originais,
  neutros em gênero quando o NPC é genérico), mas não chega à variedade de um modelo. Os níveis
  Literário e Épico são plenos só com IA.
- A biblioteca canônica (etapa 7, pausada no bloco 7B) tem dados de personagens em
  `data/lore/characters/*`, ainda sem motor nem testes. A 7.2 só **lê** esses dados (equipe de
  Hogwarts e colegas do ano, quando a preferência de cânone estiver ligada e a data bater) para
  povoar cenas; não conclui a etapa 7 nem decide acontecimentos canônicos. Com o cânone desligado,
  as cenas usam personagens originais/genéricos.
- Nenhum benchmark de geração longa será declarado sem execução real no navegador do usuário.

## Resultado (7.2J)

Ver `PROJECT_STATUS.md` (implementado, limitações) e `docs/TESTS.md` (execução real). Guias novos:
`CHAPTER_BASED_NARRATIVE.md`, `LITERARY_NARRATIVE_GUIDELINES.md`, `NARRATIVE_PACING.md`,
`MEANINGFUL_DECISIONS.md`.

Desvios em relação à arquitetura proposta acima:
- Os acontecimentos ficaram num único arquivo de dados (`data/narrative/storyBeats.ts`), não numa
  pasta `beats/*`.
- O WebLLM não gera um plano em JSON: reescreve o texto de cada cena já decidida pelo motor (mais
  seguro com janela de 4096 tokens; o motor continua escolhendo os acontecimentos).
- `showRewards`, `showChance`, `stopOnCritical` e `autoMinorActions` existem no formato, mas não
  aparecem nas Configurações porque ainda não mudam nada.
