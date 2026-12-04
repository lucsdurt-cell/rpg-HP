# Arquitetura

## Visão geral

Aplicação de página única (SPA) em React + TypeScript estrito, empacotada com Vite.
Toda a lógica roda no navegador. Não há servidor nesta etapa.

```
┌──────────────┐   intenções   ┌──────────────┐   regras puras   ┌──────────────┐
│  Interface   │ ────────────▶ │   Stores     │ ───────────────▶ │   Engine     │
│ components/  │ ◀──────────── │  (Zustand)   │ ◀─────────────── │  engine/     │
│ pages/       │  view models  └──────┬───────┘   resultados     └──────────────┘
└──────────────┘                      │
                                      ▼
                         ┌────────────────────────┐      ┌──────────────────┐
                         │ services/storage       │      │ data/ (conheci-  │
                         │ services/validation    │      │ mento, registros,│
                         │ services/ai (etapa 20) │      │ demonstração)    │
                         └────────────────────────┘      └──────────────────┘
```

Regra central: **a interface nunca calcula regras**. Ela recebe *view models* prontos
(`src/types/view.ts`) e dispara intenções. O motor decide; os serviços persistem; a IA
(futura) apenas propõe narrativa — nunca altera valores mecânicos.

## Tecnologias

| Área | Escolha | Observação |
|---|---|---|
| UI | React 19.3, React DOM | componentes funcionais |
| Linguagem | TypeScript 5.9 (`strict`, `noUncheckedIndexedAccess`) | |
| Build | Vite 7 | divisão de código por rota (`React.lazy`) |
| Estilo | Tailwind CSS 4 + tokens CSS | `@theme inline` mapeia tokens → utilidades |
| Estado | Zustand 5 | seletores específicos |
| Rotas | React Router 7 (data router) | URL é a fonte de verdade da página ativa |
| Validação | Zod 4 | preferências, rascunho, campanha, comandos mecânicos e temporais, estado temporal |
| Ícones | lucide-react | |
| Fontes | @fontsource (Cinzel, Cormorant Garamond, Lora, Inter) | locais, OFL |
| Testes | Vitest 5 + Testing Library + jsdom | |
| Lint | ESLint 9 + typescript-eslint + jsx-a11y + react-hooks | |
| Persistência | Dexie.js 4 (IndexedDB) | **etapa 5** — carregado sob demanda (chunk `db`); testes com fake-indexeddb |
| Gráficos futuros | Recharts | etapa com estatísticas — ainda não instalado |

## Estrutura atual

```
src/
  app/            App, router (rotas + lazy), RootLayout, meta (versão/etapa)
  components/
    ui/           biblioteca base: Button, IconButton, Card, Panel, Modal, Drawer, Tooltip,
                  Tabs, Badge, ProgressBar, ResourceBar, StatCard, SectionHeader,
                  CharacterPortrait, CharacterCard, ConfirmDialog, SearchInput, Select,
                  Checkbox, Switch, DataTable (+ buttonStyles)
    feedback/     EmptyState, LoadingState, ErrorState, Notification, NotificationCenter,
                  RouteErrorBoundary
    narrative/    NarrativeChapter, NarrativeBlockRenderer, NarrativeParagraph, DialogueBlock,
                  ChapterDivider, EventCard, blocks (evento, resultado, mudança de atributo,
                  descoberta, conquista, relatório de período), ChoiceCard, ChoiceList,
                  CustomActionInput
    layout/       GameLayout (4 regiões), TopBar, ContextPanel, SaveIndicator, DemoBanner,
                  MenuLayout, GameOutletContext
    navigation/   SidebarNav (categorias recolhíveis, modo trilho)
    forms/        TextField, NumberField, RangeField, OptionCards, ChipSelect, DateField (3 campos),
                  TimeField (hora:minuto), LockToggle, FormSection
    character/    CharacterSheetView (ficha a partir de um modelo pronto do motor)
    mechanics/    painéis da ficha (atributos, rank, condições, avaliações, histórico)
    time/         (etapa 4) ClockSummary, DayAgenda, MonthCalendar, AdvanceTargetPicker,
                  AdvanceOptionsForm, AdvancePreviewCard, AdvanceProgress, AdvanceStatusCard,
                  DecisionPanel, PostponeDialog, AppointmentEditor/List, ReminderEditor/List,
                  RoutineCard/Editor, TemplatePicker, ProjectCard/Editor, ReportPanel, SummaryTable,
                  TimelineList, AutomationPanel, TimeProfilePanel, AcademicCalendarPanel, TimeEmptyState,
                  YearCalendar (visão anual), WeekAgenda, BreakdownTable, DevelopmentReportPanel,
                  ProjectEffortChart, MethodEditor, SequenceEditor, MethodsPanel (métodos/fases)
    decor/        CastleBackdrop (SVG original), OrnamentDivider
  pages/          menu/, campaign/{StoryPage,CharacterSheetPage (7 abas)}, encyclopedia/, settings/, saves/,
                  modules/, lab/LabPage (/laboratorio, isolado), NotFound
    creation/     NewCampaignPage (início/rascunho), CreationWizardPage (assistente), CharacterPreview,
                  IssueList, useDraftEditor, steps/*Step.tsx (10 seções, carregadas sob demanda)
    time/         (etapa 4, carregadas sob demanda) TimePage (avançar, hoje, relatório, histórico,
                  automação), CalendarPage (ano, mês, semana, compromissos, lembretes, calendário
                  escolar), RoutinesPage (atuais, modelos, métodos de treino), ProjectsPage;
                  sections/*Section.tsx (Year, Month, Week, Today, Advance, Report, History…)
  engine/
    narrative/    choices.ts (rótulos, disponibilidade, confirmação), customAction.ts (validação)
    creation/     regras puras da criação: rng (semente), dates (idade derivada, ano escolar),
                  attributes, talents, family, defaults (rascunho padrão, modos, épocas, predefinições),
                  generator (aleatório com bloqueios), validation (error/warning/unusual/future),
                  buildCampaign (normaliza e monta a campanha), introChapter, campaignView, sheet, money
    mechanics/    MOTOR DE REGRAS (etapa 3), puro: curve (D(A), ponto fixo), character (traços, tetos,
                  talentos), attributes, modifiers, vitals (energia/saúde/fadiga, recuperação),
                  training, consolidation, methods, knowledge, experience, ranks, evaluation,
                  comparison, actions (ações genéricas), luck, maintenance, events, random (fluxos),
                  commands (contrato Zod, transação, idempotência, permissões da IA; comando
                  `time-block` da etapa 4), simulation (individual/agrupado, NPCs, `extrapolate`),
                  factory (protagonista/fixtures), presentation (view models da ficha), lab
    time/         MOTOR TEMPORAL (etapa 4), puro: calendar (minuto do mundo, gregoriano proléptico),
                  duration, age, seasons, dayPeriods, academic (calendário escolar por ano), context
                  (contexto do dia), current (estado atual, `continueBlockReason`), routines,
                  events (fila, dependências, visibilidade, paradas), apply (blocos de tempo → motor
                  de progressão), ledger (estatísticas, relatórios, agregação), advance (janelas,
                  interrupções, blocos agrupados), commands (comandos temporais), initialState,
                  campaignTime (ponte campanha ↔ motor), methodSequence (fases de método → rotinas
                  em ciclo de N dias)
      presentation/ view models do tempo (clockView, agendaView, planningView, advanceView,
                  reportView, profileView, forms, options, labels, yearView, weekView,
                  periodReport, methodsView) — a interface nunca calcula regras
    scheduler/    recurrence (ocorrências sob demanda), planner (plano do dia, conflitos, multitarefa)
    memory/       (etapa 5, puro) records (casca comum, índices), commands (comandos de memória,
                  lista da IA), visibility (observadores e níveis), promises, facts (validade,
                  contradições), archive (estado confirmado → arquivo histórico), relevance
                  (pontuação explicável, diversidade), context (pacote para o mestre narrativo,
                  orçamento), summaries (resumos por regras), integrity, checksum, normalize,
                  presentation (view models de salvamentos, cartões, registros)
  data/
    navigation/   modules.ts — registro de módulos (status + etapa)
    encyclopedia/ structure.ts — categorias e política de fontes
    demo/         demoSession.ts, demoActions.ts — SOMENTE modo demonstração
    creation/     options (rótulos pt-BR), eras, nationalities, names, talents, archetypes,
                  campaignModes (predefinições de um único CampaignRules), characterPresets
    rules/        mechanicsRules (TODOS os parâmetros, versionados), attributeInfo, activities,
                  profiles (perfis de simulação), talentEffects, rankRules, knowledgeAreas,
                  genericActions, testFixtures (personagens FICTÍCIOS de teste),
                  timeRules (regras temporais versionadas: calendário, agendamento, necessidades,
                  rotinas, projetos, avanço, interrupções, agregação)
    time/         activityCatalog (atividades temporais → motor), locations (locais, transportes,
                  rotas), routineTemplates (modelos de rotina)
    roadmap.ts
  services/
    storage/      preferencesStorage.ts (v2 + migração v1→v2), campaignRepository.ts (contrato
                  `CampaignRepository` + implementações local/indisponível; padrão = IndexedDB),
                  draftStorage.ts (rascunho, gravação agrupada),
                  portraitStore.ts (IndexedDB nativo, ≤512 px), safeStorage.ts,
                  campaignMigrations.ts (v1 → v2 → v3, carregada sob demanda, backup do original)
    validation/   preferencesSchema.ts, creationSchemas.ts (rascunho e campanha v3), mechanicsSchemas.ts
                  (estado mecânico), timeSchemas.ts (estado temporal e contratos), dateSchema.ts
    persistence/  (etapa 5) db (esquema Dexie), database (abertura + migração do localStorage),
                  idbRepository (repositório IndexedDB: revisões, fila, checkpoints automáticos,
                  diário de operações, bloqueio de abas), campaignDb (campanhas, estado, registros),
                  checkpoints (criar, restaurar, ramificar, retenção), transfer (exportar/importar),
                  recovery (validar, diagnosticar, migrar de novo), memoryDb (comandos, consultas,
                  linha do tempo, resumos, contexto), legacyImport, tabLock, codec (gzip, bytes),
                  storageInfo, meta (política e versões), actions (fachada usada pela interface)
    lab/          simulationRunner.ts (Web Worker com contingência na thread principal)
    time/         advanceLoop.ts (laço comum `driveAdvance`), advanceRunner.ts (Worker ou thread
                  principal, com contingência)
  workers/        simulation.worker.ts (laboratório), timeAdvance.worker.ts (avanços longos)
  bench/          timeBenchmark.ts (`npm run bench:time`), memoryBenchmark.ts + centuryDataset.ts
                  (`npm run bench:memory`; dados simulados marcados) — fora do bundle
  stores/         settingsStore, uiStore, sessionStore, creationStore, campaignStore
  hooks/          useApplyPreferences, useMediaQuery, useFocusTrap, useGameViewModel, useCampaignList,
                  useTimeSim (estado temporal congelado durante avanços), useTimeActions (comandos + avisos),
                  useRouteTab (aba ↔ `?aba=` da URL), useAsync (carregamento assíncrono com recarga)
  types/          domain.ts (contratos de domínio), view.ts (view models), creationEnums.ts (IDs estáveis)
  utils/          format.ts, resources.ts, cn.ts
  styles/         tokens.css, index.css, fonts.ts
  tests/          setup, utilitários e suítes
```

## Sistema de cores e contraste

Fonte única: `src/styles/tokens.css` (variáveis `--ww-*`), mapeada para utilidades Tailwind em
`src/styles/index.css` (`@theme inline`). Os temas das casas e o alto contraste só redefinem
variáveis; componentes nunca usam hexadecimais.

| Papel | Token | Utilidade | Uso |
|---|---|---|---|
| Fundo principal / secundário | `--ww-bg`, `--ww-bg-secondary` | `bg-bg`, `bg-bg-secondary` | página, campos |
| Superfícies | `--ww-surface`, `--ww-surface-raised` | `bg-surface`, `bg-surface-raised` | painéis, elevados |
| Texto principal | `--ww-text` | `text-ink` | conteúdo |
| Texto secundário | `--ww-text-secondary` | `text-ink-secondary` | descrições |
| Texto auxiliar | `--ww-text-muted` | `text-ink-muted` | rótulos, legendas |
| Desabilitado | `--ww-text-disabled`, `--ww-disabled-opacity` | `text-ink-disabled`, `opacity-disabled` | estados inativos (legíveis) |
| Placeholder | `--ww-placeholder` | `placeholder:text-placeholder` | campos vazios |
| Títulos / destaque | `--ww-heading`, `--ww-accent(-strong)` | `text-heading`, `text-accent(-strong)` | títulos, seleção |
| Estados | `--ww-success`, `--ww-warning`, `--ww-danger`, `--ww-info`, `--ww-arcane` | `text-success` … | mensagens; fundos tingidos com `/10`–`/25` |
| Botão preenchido | `--ww-accent-fill(-hover)`, `--ww-on-accent` | `bg-accent-fill`, `text-on-accent` | botão principal, marcado |
| Bordas | `--ww-border`, `--ww-border-control` | `border-line`, `border-line-control` | divisórias / controles (≥ 3:1) |
| Foco | `--ww-focus` | `outline` global em `:focus-visible` | teclado |

Regras estruturais em `index.css` (`@layer base`): tabelas, listas de `<select>`, `<a>`, `mark`,
placeholders (opacidade 1), autopreenchimento do navegador e controles desabilitados herdam
cores do tema — nenhuma cor padrão do navegador (preto/azul) aparece sobre fundo escuro.
A cor da casa (`--ww-house`) é decorativa (bordas, brasões, gradientes), nunca cor de texto.

**Regra permanente:** todo novo componente usa este sistema e respeita WCAG 2.2 AA no tema
escuro; nenhuma nova página pode introduzir texto escuro sobre fundo escuro.

**Verificações automáticas:**
- `src/tests/contrast.test.ts` (Vitest, sem navegador): calcula o contraste de todos os papéis de
  texto sobre todos os fundos, em todos os temas e no alto contraste.
- `scripts/contrast-audit.cjs` (`npm run audit:contrast`, ferramenta de desenvolvimento, fora do
  bundle): percorre a interface renderizada em Chromium (todas as rotas, abas da ficha e do
  laboratório, criação, diálogos, gaveta, notificações, hover e foco por teclado) em 4 larguras ×
  5 temas, calculando a cor final com alfa e opacidade herdada.

## Responsabilidades e estado

| Store | Conteúdo | Persistido? |
|---|---|---|
| `settingsStore` | preferências visuais | sim (`localStorage`, envelope `{version, savedAt, data}`) |
| `uiStore` | painéis, drawers, modal ativo, notificações | não (padrões de painel vêm das preferências) |
| `sessionStore` | `isDemo`, `activeCampaignId` | não |
| `creationStore` | rascunho da criação, estado da gravação | sim (`wwrpg:creation-draft`, agrupado ~600 ms + flush em pagehide) |
| `campaignStore` | campanha real carregada (inclui `state.time`); `saveStatus`/`saveMessage` (indicador), `readOnlyReason`, `openNotice`, `loadError`; `advanceUi` | campanha sim (IndexedDB via `CampaignRepository`; `wwrpg:last-campaign` no localStorage); fila de gravação serializada; `advanceUi` não |

A página ativa é derivada da URL. Rotas:

- `/` menu · `/nova-campanha` · `/nova-campanha/:etapa` (assistente) · `/carregar` · `/importar` · `/recuperacao/:campaignId` · `/enciclopedia` · `/configuracoes` · `/creditos`
- `/demo/*` — painel com dados ilustrativos (`GameLayout mode="demo"`)
- `/campanha/*` — painel da campanha real (sem campanha: estados vazios e "—")
- filhos do painel: índice (História), `ficha` (aba Identidade), `atributos` (aba Atributos), `tempo`, `calendario`, `rotinas`, `projetos`,
  `enciclopedia`, `diario`, `memorias`, `salvamentos`, `configuracoes`, `modulo/:id` (na demonstração, as páginas de tempo
  mostram um estado vazio explicativo: não há relógio, agenda nem rotinas fictícias, e nada é gravado)
- `/laboratorio` — ferramenta de teste do motor (personagens fictícios em memória; nunca grava)

## Fluxo de dados no painel

`GameLayout` → `useGameViewModel(mode)` → `{ topBar, chapter, context }` → `TopBar`,
`StoryPage`, `ContextPanel`. No modo `campaign`, o hook lê `campaignStore` e usa
`engine/creation/campaignView` e `introChapter` (a idade é sempre derivada das datas).
`RootLayout` restaura a última campanha (`hydrateLast`) ao abrir o app.

## Criação de personagem (etapa 2)

Rascunho (`CharacterCreationDraft`) → validação (`validateDraft`) → `buildCampaign` (normaliza
textos, gera IDs, protagonista, família, vínculos, talentos, contexto inicial e snapshot
imutável) → `campaignSchema.parse` → repositório → `campaignStore`. O snapshot inicial é só
histórico; o estado atual vive em `state`. Talentos ocultos nunca aparecem por nome.

## Motor de progressão (etapa 3)

Toda alteração mecânica passa por **um** caminho:
`useCampaignStore.dispatch(comando, origem)` → `import('engine/mechanics/commands')` (sob demanda)
→ `executeCommand` (valida com Zod, recusa comandos proibidos à IA e `operationId` repetido,
executa a regra pura, gera eventos/instantâneos, valida o estado resultante) → repositório →
store. Componentes nunca calculam regras: a ficha usa `presentation.ts`. Derivados (total,
efetivo, rank, máximos) nunca são armazenados. Não há timers: a recuperação e a expiração só
acontecem com duração explícita (comandos `rest`/`train` ou blocos de tempo da etapa 4).

## Motor temporal (etapa 4)

Detalhes técnicos completos: `docs/TIME_SYSTEM.md`.

```
Interface (pages/time, components/time)  ──intenções──▶  campaignStore
   ▲  view models (engine/time/presentation)               │ dispatchTime(cmd) ─▶ executeTimeCommand ─▶ state.time
   │                                                       │ advanceTime / continueAdvance / cancelAdvance
   │                                                       ▼
   │                                   services/time/advanceRunner ── Worker (> 30 dias) ou thread principal
   │                                                       │ driveAdvance: stepAdvance (≤ 14 dias de jogo) + ponto de controle
   │                                                       ▼
   │                         engine/time/advance ── planner/recurrence (plano do dia) · events (fila)
   │                                                       │ comando `time-block`
   │                                                       ▼
   └──────── campanha salva ◀── repositório ◀── executeCommand (engine/mechanics) ─▶ apply.ts ─▶ treino,
                                                         recuperação, consolidação, passagem do tempo (etapa 3)
```

- **Fonte única do tempo:** `state.time.clock.now` (minuto do mundo). `world.currentDate` é
  derivado e atualizado por `applySim`; o motor da etapa 3 recebe a data em `EngineContext`.
- **Dois caminhos de escrita, nenhum direto:** mudanças de agenda/rotinas/projetos/acontecimentos
  passam por `executeTimeCommand` (via `dispatchTime`); efeitos mecânicos do tempo passam por
  `executeCommand` com o comando `time-block` (validado por Zod, idempotente). Treino/descanso
  diretos (`dispatch`) consomem tempo do mundo com `occupyNow`.
- **Determinismo:** o motor é puro; o mesmo laço `driveAdvance` roda no Worker e na thread
  principal, então o resultado não depende do caminho. Avanços em pedaços ou de uma vez dão o
  mesmo resultado (plano do dia em cache, segmentos em andamento pendentes).
- **Pontos de controle:** cada passo emite um estado consistente; o store salva no máximo a cada
  1 s e no fim; cancelamento atendido no próximo ponto seguro; recarga converte avanço "em
  execução" em interrompido (`recoverAfterReload`).
- **Interface durante avanços:** `useTimeSim` congela a simulação usada pelas páginas pesadas
  (agenda, relatórios) e só o relógio leve (`live`) atualiza a cada ponto de controle; o progresso
  vem de `advanceUi`. Comandos ficam bloqueados enquanto o avanço roda.
- **Carregamento:** as páginas de tempo e o motor pesado (advance, planner, recurrence, commands,
  ledger, apply, routines, modelos de rotina) carregam sob demanda. O caminho inicial inclui só o
  necessário para validar a campanha e mostrar o relógio, o local, a fase escolar e os próximos
  acontecimentos na barra superior e no painel de contexto: `timeSchemas`, `timeRules`,
  `calendar`, `age`, `seasons`, `dayPeriods`, `academic`, `context`, `current`, `events` (fila),
  `data/time/{activityCatalog,locations}` e `presentation/{clockView,labels}` — verificado por
  busca de textos exclusivos de cada módulo no pacote gerado. O React e o React Router ficam num
  pacote próprio (`manualChunks`), mais estável em cache.
- **Persistência:** campanha `schemaVersion` 3 com `state.time` (`schemaVersion` 1 e
  `rulesVersion` 0.4.0 próprios). Migração v2 → v3 encadeada após v1 → v2, com cópia de segurança.
- **Visões de agenda:** `presentation/{yearView,agendaView,weekView,periodReport,methodsView}`
  são funções puras sobre o estado; os componentes só exibem. Anos limitados a 1–9999
  (`CalendarRules`): navegação nula nos limites, nunca datas inválidas.
- **Métodos e sequências:** `define-method` (comando mecânico, fora da IA) grava o método;
  `create-method-sequence` (comando temporal, fora da IA) cria atomicamente uma rotina por fase
  com recorrência `cycle` e metadados `sequence`. A eficiência continua vindo de `evaluateMethod`.
- **Rotas:** importar roteamento somente de `react-router-dom` (um único pacote no bundle).
- **Regra de continuação única:** `continueBlockReason` (`engine/time/current.ts`) decide se um
  avanço interrompido pode continuar — usada pelo motor, pelo painel e pela prévia.

## Persistência e memória (etapa 5)

Detalhes: `docs/SAVE_SYSTEM.md`, `docs/MEMORY_SYSTEM.md`, `docs/DATA_SCHEMA.md`,
`docs/CONTEXT_RETRIEVAL.md`.

```
componente → campaignStore.dispatch / dispatchTime / advanceTime
          → motor (executeCommand / executeTimeCommand) valida e calcula
          → fila de gravação → CampaignRepository.saveCampaign (IndexedDB)
               → saveState (transação: estado + revisão + soma + arquivo histórico derivado)
               → checkpoint de período quando devido; retenção
          → indicador de salvamento (saveStatus) e aviso às outras abas (BroadcastChannel)

páginas de memória/salvamentos → services/persistence/actions (fachada)
          → memoryDb / checkpoints / transfer / recovery (consultas já filtradas por visibilidade)
          → view models puros em engine/memory/presentation.ts
```

- **Fonte de verdade:** estado confirmado (`states`) para mecânica/tempo/agenda; registros
  (`entries`) para o que aconteceu, quem sabe e o que foi prometido.
- **Isolamento:** chaves `[campaignId+id]` e prefixo `campaignId|` em todos os índices.
- **Concorrência:** revisão esperada em cada gravação; Web Locks escolhe a aba escritora;
  BroadcastChannel sincroniza leitoras.
- **Abas por rota:** páginas com abas usam `useRouteTab` (`?aba=`), e os links do menu levam à aba
  certa (Ficha → Identidade; Atributos → Atributos).
- Componentes nunca chamam o Dexie diretamente: sempre `actions.ts`.

## Mestre narrativo (etapa 6)

Detalhes: `docs/NARRATIVE_SYSTEM.md`, `docs/CHOICE_SYSTEM.md`, `docs/ACTION_RESOLUTION.md`,
`docs/AI_INTEGRATION.md`, `docs/NARRATIVE_PROMPTS.md`, `docs/NARRATIVE_CONSISTENCY.md`.

```
História (pages/campaign/story/*) → campaignStore.narrate(op)
   → engine/narrative/turn.ts (puro): interpretar → validar → narrative-resolve (motor)
        → occupyWith/time-block (tempo) → executeTimeCommand / executeMemoryCommand
        → reações, consequências, narração local, decisão/consequência para a memória
   → saveState (MESMA transação: estado + registros de memória + corpo do capítulo)
   → opcional: services/narrative/proxyProvider → proxy (server/) → consistência → só o texto muda
   → pedido de avanço longo → advanceTime real → cena de transição
```

- Estado em `campaign.state.narrative` (opcional, versão própria); recarregar nunca cria cena.
- A IA nunca altera mecânica, tempo ou memória; texto inconsistente é descartado.
- Preferências narrativas ficam na campanha; configuração do provedor no localStorage, sem segredos.

## Onde os sistemas futuros serão implementados

| Etapa | Local previsto |
|---|---|
| 2 Criação de personagem | ✅ `pages/creation/`, `engine/creation/`, `data/creation/`, `services/validation/creationSchemas.ts` |
| 3 Atributos e ranks | ✅ `engine/mechanics/`, `data/rules/`, `components/mechanics/`, `pages/lab/` |
| 4 Calendário e rotinas | ✅ `engine/time/`, `engine/scheduler/`, `data/time/`, `data/rules/timeRules.ts`, `services/time/`, `pages/time/`, `components/time/` |
| 5 Salvamento e memória | ✅ `services/persistence/`, `engine/memory/`, `data/rules/memoryRules.ts`, `pages/saves/`, `pages/records/`, `pages/menu/ImportPage`/`RecoveryPage` |
| 6 Mestre de RPG | ✅ `engine/narrative/`, `data/narrative/`, `data/rules/narrativeRules.ts`, `services/narrative/`, `pages/campaign/story/`, `server/` (proxy opcional) |
| 7 Lore | 🔶 `data/lore/` (biblioteca), `engine/lore/` (cânone por data, enciclopédia), `engine/reference/` + `services/reference/` (livros importados localmente), `pages/encyclopedia/`, `pages/settings/ReferenceBooksSection` |
| 8 Linha do tempo | `engine/world/`, `engine/events/`, `pages/timeline/` |
| 9 NPCs | `engine/relationships/`, `engine/world/` |
| 10 Hogwarts | `engine/education/`, `pages/hogwarts/` |
| 11–13 Magia | `engine/magic/`, `data/spells/`, `pages/grimoire/`, `pages/training/` |
| 12 Combate | `engine/combat/`, `data/items/` |
| 14 Quadribol | `pages/quidditch/`, `engine/` dedicado |
| 15 Pesquisa | `engine/research/`, `pages/research/` |
| 16 Economia | `engine/economy/`, `pages/economy/`, `pages/business/` |
| 17 Exploração | `engine/world/`, `pages/world/` |
| 18 Família | `engine/genealogy/`, `pages/family/` |
| 19 Envelhecimento | `engine/aging/` |
| 20 IA | `services/ai/` — gera texto e propõe intenções; o motor valida e aplica |

## Estratégia de expansão

- Novos tipos de bloco narrativo: adicionar à união `NarrativeBlock` e ao `NarrativeBlockRenderer`
  (o `switch` exaustivo falha na compilação se faltar um caso).
- Novos módulos: alterar `status` no registro de módulos e adicionar rota filha.
- Domínios crescem via campos opcionais ou `extensions`, sempre com `schemaVersion`.
- Grandes volumes (milhares de capítulos): capítulos ficarão no IndexedDB e serão carregados
  sob demanda; a interface nunca recebe a campanha inteira de uma vez.

## Narrativa por capítulos (etapa 7.2)

| Módulo | Camada | Papel |
|---|---|---|
| `data/narrative/storyBeats.ts` | data | Acontecimentos da história e do cotidiano |
| `engine/narrative/beats.ts` | engine | Próximo acontecimento válido, texto e presentes |
| `engine/narrative/passage.ts` | engine | `continuePassage`: encadeamento, esperas, paradas |
| `engine/narrative/decisions.ts` | engine | Seleção e decisões significativas |
| `engine/narrative/timeCommands.ts` | engine | Pedidos de tempo em linguagem natural |
| `engine/narrative/continuity.ts` | engine | Fatos críticos, resumo, "não repetir" |
| `engine/narrative/passageText.ts` | engine | Prompt, limpeza e validação do texto de passagens |
| `services/narrative/webllmPassage.ts` | services | Geração em streaming pelo WebLLM |
| `pages/campaign/story/ChapterBook.tsx` | pages | Capítulo como livro |
| `stores/uiStore.ts` (`readingMode`) | stores | Modo leitura |

## Linha temporal (etapa 8)

| Camada | Onde | Papel |
|--------|------|-------|
| Tipos | `src/types/history.ts` | Definições de acontecimentos, condições, efeitos, intervenções |
| Esquemas | `src/services/validation/historySchemas.ts` | Estado `state.history` (versão 1) e comandos |
| Dados | `src/data/history/{events,world,interventions}.ts` | Cânone congelado, pessoas, objetos, objetivos |
| Regras | `src/data/rules/historyRules.ts` | Limites, atrasos, crenças (versionado) |
| Motor | `src/engine/history/registry.ts`, `conditions.ts`, `core.ts` | Índices, avaliação, sincronização |
| Comandos | `src/engine/history/commands.ts` | `executeHistoryCommand` (idempotente, validado) |
| Ponte | `src/engine/history/context.ts`, `narrative.ts` | Campanha → contexto; notícias e decisões na narrativa |
| Visões | `src/engine/history/view.ts` | Linha do tempo, mudanças, causas, comparação |
| Validação | `src/engine/history/validate.ts` | Definições sem referências quebradas nem ciclos |
| Interface | `src/pages/world/*` | Módulo Linha do tempo (`/campanha/linha-do-tempo`) |

Fluxo: ação/continuação/avanço → relógio muda → `withHistory` (loja, import sob demanda) →
`syncHistory` até `clock.now` → estado salvo junto com a campanha. Passagens chamam
`syncCampaignHistory` a cada passo para contar notícias e oferecer oportunidades; `runTurn`
resolve decisões `historical` pelo motor (`narrative-resolve` + `intervene`).

## Autonomia dos NPCs e vida social (etapa 9)

| Camada | Onde | Papel |
|--------|------|-------|
| Vocabulário e tipos | `src/data/npc/vocabulary.ts`, `src/types/npc.ts` | Traços, valores, emoções, dimensões, categorias |
| Esquemas | `src/services/validation/socialSchemas.ts` | Estado `state.social` (versão 1) e comandos sociais |
| Dados | `src/data/npc/{profiles,goals,activities,schedules,relations,groups,secrets,dialogue,population}.ts` | Perfis, objetivos, atividades, rotinas, sementes canônicas |
| Ações históricas | `src/data/history/npcActions.ts` | Ações autônomas que mudam a linha temporal (`npc-action`) |
| Regras | `src/data/rules/npcRules.ts` | Parâmetros versionados (`NPC_RULES_VERSION`) |
| Motor | `src/engine/npc/{registry,personality,decision,schedule,progression,relationships,romance,knowledge,groups,simulate}.ts` | Identidade, decisões, relações, simulação adaptativa |
| Comandos | `src/engine/npc/commands.ts` | `executeSocialCommand` (idempotente, validado, IA só consulta) |
| Ponte | `src/engine/npc/context.ts`, `narrative.ts` | Campanha → contexto; iniciativas viram cenas; contexto percebido para o narrador |
| Falas | `src/engine/dialogue/compose.ts` | Fala composta por intenção, voz, humor e relação |
| Visões | `src/engine/npc/view.ts` | Lista de pessoas, ficha, grupos, promessas, diário, simulação |
| Interface | `src/pages/social/*` | Módulo Relacionamentos (`/campanha/relacionamentos`) |

Fluxo: relógio muda → `withHistory` (loja) → `syncHistory` → `syncCampaignSocial` (cria a camada na
data atual se faltar, simula até `clock.now`, reaplica a história se um NPC agiu) → salvo junto com a
campanha. Ações do jogador: `useCampaignStore.dispatchSocial` → `executeSocialCommand`. Na narrativa,
`continuePassage` oferece iniciativas (`soc:<id>`) e `runTurn` resolve a decisão `social` e aplica
`applySceneSocial` a ações com alvo `npc:<slug>`.

## Hogwarts como instituição viva (etapa 10)

| Camada | Onde | Papel |
|--------|------|-------|
| Esquemas | `src/services/validation/schoolSchemas.ts` | Estado `state.school` (versão 1) e comandos escolares |
| Dados | `src/data/school/{subjects,curriculum,houses,institution,teaching,regulations,library,life}.ts` | Disciplinas, 222 unidades, casas, cargos, perfis de professores, regulamento, acervo, clubes, cartas, eventos |
| Regras | `src/data/rules/schoolRules.ts`, `schoolActivities.ts` | Parâmetros versionados (`SCHOOL_RULES_VERSION`); atividades de aula e estudo |
| Motor | `src/engine/school/{timetable,institution,sorting,learning,assessment,points,discipline,library,simulate}.ts` | Grade, escola na data, Chapéu, unidades, provas, pontos, disciplina, biblioteca, ano letivo |
| Ponte | `src/engine/school/{context,advance}.ts` | Campanha → contexto; rotinas de aula; provas/detenções na agenda; avanços divididos nos marcos |
| Comandos | `src/engine/school/commands.ts` | `executeSchoolCommand` (idempotente, validado, IA só consulta) |
| Narrativa | `src/engine/school/{narrative,intent}.ts` | Aula real da cena; ações escritas escolares |
| Visões | `src/engine/school/view.ts` | View model das 12 abas (sem spoilers) |
| Interface | `src/pages/hogwarts/*` | Módulo Hogwarts (`/campanha/hogwarts`) |

Fluxo: relógio muda → `withHistory` (loja) → `syncHistory` → `syncCampaignSocial` → `syncCampaignSchool`
(cria a camada na data atual se faltar, simula até `clock.now`, reconcilia rotinas de aula e aplica provas
e detenções por `executeTimeCommand`) → salvo junto com a campanha. Ações do jogador:
`useCampaignStore.dispatchSchool` → `executeSchoolCommand`. `advanceTime` divide avanços longos nos marcos
escolares (`schoolMilestones`). Na narrativa, `continuePassage` usa `schoolClassFor` nas cenas de aula e
`runTurn` tenta `schoolActionOf` antes do fluxo genérico.
