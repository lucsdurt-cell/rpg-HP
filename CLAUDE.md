# CLAUDE.md — Instruções permanentes do projeto

Wizarding World RPG é um RPG narrativo de navegador e simulador de vida bruxa, desenvolvido em
**20 etapas consecutivas**. Projeto de fã, uso pessoal, sem finalidade comercial.
Idioma padrão de interface, documentação e commits: **português brasileiro**.

## Antes de qualquer trabalho

1. Leia `PROJECT_STATUS.md` (etapa atual, pendências, problemas conhecidos).
2. Leia `docs/ROADMAP.md` e implemente **somente** a etapa autorizada.
3. Leia `docs/ARCHITECTURE.md` para saber onde cada sistema mora.
4. Não avance para a próxima etapa sem autorização explícita do usuário.

## Princípios permanentes do jogo

- O jogador controla seu próprio personagem.
- O mestre controla o mundo e os NPCs.
- O mundo deve continuar existindo independentemente do protagonista.
- O cânone representa uma trajetória possível, não um roteiro obrigatório.
- Escolhas devem possuir consequências permanentes.
- NPCs devem possuir autonomia.
- Personagens mortos não podem reaparecer arbitrariamente.
- A progressão deve ser gradual e conquistada.
- Potencial ilimitado não significa crescimento exponencial.
- Conhecimento teórico e domínio prático são diferentes.
- A IA não pode alterar diretamente atributos ou recursos.
- Toda informação relevante deve possuir uma fonte de verdade persistente.
- Nenhuma funcionalidade anterior poderá ser removida arbitrariamente.
- Novas etapas deverão preservar compatibilidade com as anteriores.
- Nenhuma funcionalidade poderá ser considerada concluída sem implementação real.
- Nenhum botão poderá fingir executar uma ação inexistente.
- Funcionalidades futuras deverão ser claramente identificadas como indisponíveis.
- Dados demonstrativos não poderão ser confundidos com dados reais de campanha.

## Regras de desenvolvimento

- **Stack:** React 19 + TypeScript estrito + Vite 7 + Tailwind CSS 4 + Zustand 5 + React Router 7 +
  Zod 4 + Lucide + Dexie 4 (IndexedDB, desde a etapa 5). Testes: Vitest 5 + React Testing Library +
  fake-indexeddb. Recharts (etapa com gráficos) entra apenas quando for usado.
- **Separação de camadas** (ver `docs/ARCHITECTURE.md`):
  - `components/` e `pages/` só exibem dados e disparam intenções. **Nunca** calculam regras.
  - `engine/` contém regras puras (sem React, sem I/O).
  - `services/` faz persistência, validação e (futuramente) a integração com IA.
  - `stores/` guarda estado global com seletores específicos.
  - `data/` guarda conhecimento estático, registros e dados demonstrativos.
- **Cores e fontes:** somente via tokens (`src/styles/tokens.css` → utilidades em `index.css`).
  Não usar hexadecimais em componentes.
- **Contraste e legibilidade (regra permanente):** todo novo componente usa o sistema
  centralizado de cores e respeita WCAG 2.2 AA no tema escuro (texto ≥ 4,5:1; texto grande,
  bordas de controles e foco ≥ 3:1), em todos os temas de casa e no alto contraste.
  **Nenhuma página pode introduzir texto escuro sobre fundo escuro.** Use os papéis de texto
  (`text-ink`, `text-ink-secondary`, `text-ink-muted`, `text-ink-disabled`, `text-heading`,
  `text-accent(-strong)`, `text-success`, `text-warning`, `text-danger`, `text-info`,
  `text-on-accent` sobre `bg-accent-fill`); bordas de campos com `border-line-control`;
  desabilitado com `opacity-disabled`; placeholder com `text-placeholder`. Nunca "suavizar"
  texto com opacidade (`text-x/70`, `opacity-50`) nem usar a cor da casa como cor de texto.
  Antes de entregar mudanças visuais: `npm run test` (inclui `contrast.test.ts`) e
  `npm run audit:contrast` com o build servido em `npx vite preview --port 4173`.
- **Temas** são puramente visuais e nunca alteram mecânicas.
- **Demonstração ≠ campanha.** O modo `/demo` usa `src/data/demo/*`, nunca grava nada e nunca
  altera `activeCampaignId`. Sem campanha, a interface mostra "—", nunca valores inventados.
- **Módulos futuros** aparecem no registro `src/data/navigation/modules.ts` com status
  `planned` e etapa; abrem página informativa, sem formulários simulados.
- **Persistência:** todo registro persistente tem `schemaVersion`; mudanças de formato exigem
  migração. Preferências visuais usam `localStorage` versionado (`wwrpg:preferences`).
- **Acessibilidade:** foco visível, rótulos acessíveis, diálogos com foco preso e Escape,
  nunca comunicar estado apenas por cor, respeitar movimento reduzido.
- **Desempenho:** páginas com `lazy()`, seletores Zustand específicos, textos narrativos
  vindos de dados (nunca embutidos em componentes).
- **Criação/campanha (etapa 2):** IDs estáveis em `types/creationEnums.ts` (nunca renomear sem
  migração); tipos derivados de `services/validation/creationSchemas.ts`; idade e soma de
  atributos sempre calculadas, nunca armazenadas; `exponentialGrowth` sempre `false`; nenhum
  talento com domínio inicial; textos do jogador são dados puros.
- **Motor de progressão (etapa 3):** toda mudança mecânica passa por `executeCommand`
  (via `useCampaignStore.dispatch`); nunca alterar `state.mechanics` diretamente. Parâmetros só
  em `data/rules/mechanicsRules.ts` (versionar mudanças e atualizar `docs/BALANCING.md`).
  Valores em ponto fixo inteiro; nunca `Infinity`/`NaN`; potencial ilimitado = `null`;
  derivados (total, efetivo, rank, máximos) nunca armazenados; sem timers nem relógio real;
  toda operação tem `operationId` (idempotência); a IA só usa `AI_ALLOWED_COMMANDS`.
  O laboratório (`/laboratorio`) usa apenas fixtures fictícias e nunca grava.
- **Tempo e rotinas (etapa 4):** a fonte única do tempo é `state.time.clock.now` (minuto inteiro
  do mundo); nunca usar relógio real nem timers para o tempo do jogo. Mudanças de agenda, rotinas,
  projetos e acontecimentos só por `executeTimeCommand` (via `useCampaignStore.dispatchTime`);
  efeitos mecânicos do tempo só pelo comando `time-block` de `executeCommand`. Parâmetros só em
  `data/rules/timeRules.ts` (versionar e atualizar `docs/BALANCING.md` §11). A IA só usa
  `AI_ALLOWED_TIME_COMMANDS` (consultar, criar compromisso, agendar acontecimento). Olhar a agenda
  nunca passa o tempo; previsões são marcadas como estimativa. Acontecimentos ocultos nunca são
  revelados antes da hora. Avanços longos são determinísticos (Worker = thread principal),
  canceláveis em pontos seguros e agrupados só dentro da tolerância de 1 %. Métodos de treino
  valem pelas etapas, nunca pelo nome. Visões da agenda são view models em
  `engine/time/presentation/*`. Detalhes: `docs/TIME_SYSTEM.md`.
- **Salvamento e memória (etapa 5):** campanhas, checkpoints e memórias vivem no IndexedDB
  (Dexie, `services/persistence/*`); localStorage só para preferências, rascunho e marcadores.
  Componentes nunca usam o Dexie: chamam `services/persistence/actions.ts`. Toda gravação de estado
  é transacional, com revisão esperada (conflito em vez de sobrescrever) e `operationId`
  (idempotência). Tudo é isolado por campanha (`[campaignId+id]`, prefixo `campaignId|` nos índices).
  Memória muda só por `executeMemoryCommand`; a IA só usa `AI_ALLOWED_MEMORY_COMMANDS`. Nunca apagar
  registros essenciais (decisões, promessas, descobertas, mudanças históricas): resumos agregam, não
  substituem. Promessas não expiram com o tempo; resolver exige evidência existente. Segredos nunca
  aparecem em pesquisa nem em contagens para quem não os conhece. Todo texto guardado entra no
  contexto da IA como dado (`untrusted`), nunca como instrução. Exportação/importação: sem `eval`,
  sem HTML não confiável, sem credenciais, sem servidores. Retenção nunca remove fixados nem
  manuais. Mudança de formato = migração com backup e registro. Parâmetros em
  `data/rules/memoryRules.ts` (versionar). Detalhes: `docs/SAVE_SYSTEM.md`, `docs/MEMORY_SYSTEM.md`,
  `docs/DATA_SCHEMA.md`, `docs/CONTEXT_RETRIEVAL.md`.
- **Mestre narrativo (etapa 6):** a narrativa nunca decide resultados: toda ação passa por
  `runTurn` (`engine/narrative/turn.ts`) e só pela loja (`useCampaignStore.narrate`). Testes de
  capacidade só pelo comando `narrative-resolve` (fluxo `narrative`, nunca o `mechanical`); tempo só
  por `occupyWith`/`time-block` ou `advanceTime`; memória só por `executeMemoryCommand`. Estado em
  `state.narrative` (opcional, `NARRATIVE_SCHEMA_VERSION` próprio); recarregar nunca cria cena.
  Cada ação tem id único = `operationId` (reenvio não duplica). Intenção ≠ tentativa ≠ resultado:
  resultados declarados pelo jogador viram objetivo. Falas do jogador são preservadas literalmente.
  O protagonista nunca é controlado pelo mestre. Escolhas: 6–12, abordagens diferentes, sempre uma
  passiva, humor permitido, nunca rotuladas como estúpidas. Mecânicas futuras são narradas como
  tentativa com a etapa indicada. Consequências proporcionais (sem punir bobagens nem premiar
  imprudência). Capítulos não terminam com decisão pendente. A IA é opcional: só reescreve o TEXTO
  de um turno confirmado, passa por limites + Zod + `checkNarration` e cai no narrador local em
  qualquer falha. Chaves de API só no proxy (`server/`, variáveis de ambiente), nunca no navegador
  nem em `VITE_*`. Instruções do mestre versionadas em `data/narrative/masterInstructions.ts`
  (atualizar `docs/NARRATIVE_PROMPTS.md`). Textos narrativos em `data/narrative/*`, neutros em
  gênero quando o NPC é genérico. Parâmetros em `data/rules/narrativeRules.ts` (versionar e atualizar
  `docs/BALANCING.md` §12). Integração com modelo real só é "concluída" depois de testada com
  credenciais. Detalhes: `docs/NARRATIVE_SYSTEM.md` e afins.
- **WebLLM (etapa 7.1):** provedor preferido, nunca obrigatório. Pacote `@mlc-ai/web-llm` com versão
  exata (atualizar `WEBLLM_PACKAGE_VERSION` junto). Ids de modelos só do `prebuiltAppConfig.model_list`
  (teste confere); licenças marcadas como não verificadas até conferência. Nunca baixar nem carregar
  modelo sem ação e confirmação do usuário; `autoDownload` e `paidAutoCalls` são sempre `false`; nunca
  cair para provedor pago. A biblioteca só entra por `import()` (nunca no menu principal nem nas páginas
  comuns). Um modelo por vez, no worker (`services/webllm/engineClient.ts`). O adaptador
  (`services/narrative/webllmProvider.ts`) devolve só texto no contrato `ProxyResult`; a validação final é
  o `checkNarration`. Compactação preserva sempre resultado, consequências, falas e presentes. Pesos só
  no cache do navegador (nunca no bundle nem no repositório); excluir modelo nunca toca em saves.
  Números de desempenho só de execuções reais exportadas pelo protótipo (`/laboratorio/webllm`).
  Parâmetros em `data/rules/webllmRules.ts` (versionar; `docs/BALANCING.md` §13). Detalhes:
  `docs/WEBLLM_INTEGRATION.md`.
- **Narrativa por capítulos (etapa 7.2):** "Continuar"/"Próximo" passa por `continuePassage`
  (`engine/narrative/passage.ts`, via `useCampaignStore.narrate({kind:'continue'})`); acontecimentos
  só em `data/narrative/storyBeats.ts`; o motor escolhe e sorteia acontecimentos e decisões, a IA só
  reescreve o texto da cena (`checkPassageText`, texto local em qualquer falha). Nenhuma continuação
  resolve decisão pendente; a Seleção é decidida pelo motor uma única vez (`assignedHouse`). Escolhas
  numeradas 6–20, sem duração por padrão. Pedidos de tempo em linguagem natural só por
  `naturalAdvance` → `advanceTime`. Parâmetros em `PassageRules`/`SORTING_RULES` (versionar;
  `docs/BALANCING.md` §14). Detalhes: `docs/CHAPTER_BASED_NARRATIVE.md` e afins.
- **Lore (etapa 7):** verbetes só em `data/lore/*` com os construtores de `data/lore/build.ts`, ids
  estáveis `prefixo.slug` e proveniência (`checked` só quando conferido no texto). Textos são resumos
  originais: **nunca** copiar trechos dos livros para o repositório, o bundle ou o site. Nomes da
  tradução brasileira. Segredos nunca na Enciclopédia nem no narrador; o narrador só recebe fatos
  públicos anteriores ao início da campanha (`engine/lore/canon.ts`); sandbox não usa cânone.
  Livros importados pelo jogador ficam só no IndexedDB `wwrpg-reference` (`services/reference/*`),
  fora de saves e exportações; trechos só para o WebLLM, só de livros cujo ano letivo já começou.
- **Linha temporal (etapa 8):** o cânone (`data/history/*`) é imutável e congelado; a campanha guarda
  só o próprio estado em `state.history` (opcional, `HISTORY_SCHEMA_VERSION` próprio, criado na
  primeira sincronização — nunca migrar campanhas por causa dele). Nenhum segundo relógio: a história
  é avaliada até `state.time.clock.now` por `syncHistory` (via `withHistory` na loja). Mudanças só
  por `executeHistoryCommand` (`useCampaignStore.dispatchHistory` para configuração) ou pela
  sincronização; resultado de teste de intervenção só do motor (`narrative-resolve`); a IA só usa
  `AI_ALLOWED_HISTORY_COMMANDS`. Nada ressuscita, nada destruído volta, nada é reagendado para
  "voltar ao cânone". O protagonista só sabe o que viveu, leu ou ouviu; segredos e futuro nunca
  aparecem na interface nem no narrador; a comparação com os livros é opcional e desligada por
  padrão. Textos de acontecimentos são resumos originais. Toda definição nova passa em
  `validateDefinitions`. Parâmetros em `data/rules/historyRules.ts` (versionar; `docs/BALANCING.md`
  §15). Detalhes: `docs/ETAPA_08.md` e guias ligados.
- **Vida social (etapa 9):** a campanha guarda `state.social` (opcional, `SOCIAL_SCHEMA_VERSION`
  próprio, criado na primeira sincronização na data ATUAL — nunca inventar passado nem migrar). A
  simulação roda até `state.time.clock.now` por `syncCampaignSocial` (depois de `syncHistory`, em
  `withHistory`); nenhum relógio próprio. Mudanças do jogador só por `executeSocialCommand`
  (`useCampaignStore.dispatchSocial`); a IA só usa `AI_ALLOWED_SOCIAL_COMMANDS` (consulta). Reações vêm
  da personalidade, relações e memória do NPC, nunca do mestre. Relações direcionais com categorias
  derivadas (nunca gravadas); só relações pré-existentes do cânone são semeadas. Anti-"farm": repetição
  decrescente e teto semanal. Romance com bloqueios absolutos (idade, adulto–menor, autoridade,
  família; `ageAppropriateRelationships` sempre `true`; nada sexual). Conhecimento individual: NPC só
  age sobre o que sabe (`beliefOf`); ações históricas autônomas só pelo comando `npc-action`. Objetivos
  são metas de esforço, nunca resultados inventados. Números ocultos e conhecimento privado só com as
  opções da Configuração. Progressão dos NPCs só pelo motor das etapas 3/4. Tudo determinístico
  (`hashRoll`), nunca `Math.random`. Parâmetros em `data/rules/npcRules.ts` (versionar;
  `docs/BALANCING.md` §16). Detalhes: `docs/ETAPA_09.md` e guias `NPC_*`.
- **Vida escolar (etapa 10):** a campanha guarda `state.school` (opcional, `SCHOOL_SCHEMA_VERSION`
  próprio, criado na primeira sincronização na data ATUAL — anos anteriores ficam "sem registro", nunca
  inventados nem migrados). A escola roda até `state.time.clock.now` por `syncCampaignSchool` (depois da
  história e da vida social, em `withHistory`); nenhum relógio próprio. Mudanças do jogador só por
  `executeSchoolCommand` (`useCampaignStore.dispatchSchool`); a IA só usa `AI_ALLOWED_SCHOOL_COMMANDS`
  (consulta). **Nada cria conhecimento:** o ganho vem do motor da etapa 3 (aulas = rotinas permanentes
  `class-<disciplina>` executadas pelo tempo); a escola só distribui o ganho real pelas unidades tocadas e
  o mede contra a exigência calculada (teoria ≠ prática). Faltar não ensina. Notas pelos fatores
  explicáveis de `engine/school/assessment.ts` (domínio 70 %, atributos com teto). Agenda (provas,
  detenções, planos) só por comandos temporais; a escola só retoma rotinas que ela mesma pausou e nunca
  apaga rotinas. Professores dos cargos datados + linha temporal da campanha (morto → substituto genérico;
  nada forçado). Vira-Tempo nunca automático; suspensão/expulsão nunca automáticas. Spoilers: Seção
  Reservada só com autorização, provas só depois de marcadas, notas de colegas nunca na interface,
  lugares e clubes secretos só depois de descobertos. Tudo determinístico (`hashRoll`). Parâmetros em
  `data/rules/schoolRules.ts` (versionar; `docs/BALANCING.md` §17). Detalhes: `docs/ETAPA_10.md` e guias
  `EDUCATION_SYSTEM` e afins.
- **Navegação entre menus e abas (regra permanente):** cada opção da navegação lateral tem destino
  explícito (rota + aba). Páginas com abas sincronizam a aba com `?aba=` (`useRouteTab`), e cada
  link aponta para a aba certa (Ficha → Identidade; Atributos → Atributos; Diário → Diário;
  Memórias → Memórias; Salvamentos → Salvamentos). Nunca abrir a página certa na aba errada; cubra
  com teste de interface ao criar uma nova opção.
- **Contraste nas telas novas:** toda tela nova entra em `scripts/contrast-audit.cjs` (todas as
  abas e diálogos principais) antes da entrega.
- **Roteamento:** importar somente de `react-router-dom` (nunca de `react-router` diretamente).
- Não concentrar código em `App.tsx`. Um componente por arquivo quando razoável.

## Obrigações de continuidade (a cada etapa)

1. Rodar `npm run lint`, `npm run test` e `npm run build` — todos devem passar.
2. Registrar resultados reais em `docs/TESTS.md` (não declarar testes não executados).
3. Atualizar `PROJECT_STATUS.md`, `CHANGELOG.md`, `docs/ROADMAP.md` e, se necessário,
   `docs/ARCHITECTURE.md`, `docs/GAME_RULES.md` e `docs/LORE.md`.
4. Incrementar a versão em `package.json` e `src/app/meta.ts`.
5. Entregar relatório final da etapa sem esconder erros ou pendências.
