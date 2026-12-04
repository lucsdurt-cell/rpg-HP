# Estado do projeto

- **Versão:** 0.10.0 — etapa 10 implementada (aguardando revisão); etapas 09 e 08 implementadas
  (aguardando revisão); etapa 7 (lore) em andamento com a biblioteca dos sete livros entregue; etapa 7.1
  (WebLLM) em andamento; etapa 7.2 implementada
- **Próxima etapa:** 11 — **não iniciar sem autorização**
- Etapa 10: `docs/ETAPA_10.md` (e guias `EDUCATION_SYSTEM`, `HOGWARTS_SYSTEM`, `ACADEMIC_*`, `TEACHING_SYSTEM`,
  `SCHOOL_*`, `STUDY_METHODS`, `OWLS_AND_NEWTS`, `HOUSE_POINTS`)
- Etapa 9: `docs/ETAPA_09.md` (e guias `NPC_*`, `SOCIAL_GRAPH`, `RELATIONSHIP_SYSTEM`, `ROMANCE_SYSTEM`,
  `SOCIAL_GROUPS`, `RUMOR_PROPAGATION`, `DIALOGUE_SYSTEM`)
- Etapa 8: `docs/ETAPA_08.md` (e guias ligados)
- Requisitos da etapa 6: `docs/ETAPA_06.md`; narrativa: `docs/NARRATIVE_SYSTEM.md`,
  `docs/CHOICE_SYSTEM.md`, `docs/ACTION_RESOLUTION.md`; IA: `docs/AI_INTEGRATION.md`,
  `docs/NARRATIVE_PROMPTS.md`, `docs/NARRATIVE_CONSISTENCY.md`; lore: `docs/LORE.md`
- Repositório: GitHub `lucsdurt-cell/rpg-hp`, trabalho no ramo `claude/project-thread-qqlrud`.

## Etapa 10 — Hogwarts como instituição viva (v0.10.0)

### Implementado (blocos 10A–10Q)
- `state.school` opcional e versionado; comandos validados por Zod, idempotentes; a IA só consulta.
- 13 disciplinas, 4 casas, 18 perfis de professores, regulamento com 16 regras, 24 lugares, 30 livros,
  8 clubes, carreiras; currículo com 222 unidades em 75 pares disciplina/ano, com pré-requisitos.
- Grade horária real (pares de casas, Astronomia à noite, voo no 1º ano, optativas com choque) virando
  rotinas permanentes de aula; instituição na data corrigida pela linha temporal da campanha.
- Chapéu Seletor pela personalidade, valores, motivações e arquétipo (sem linhagem).
- Aprendizado por unidade com distribuição exata do ganho real; teoria ≠ prática; faltas.
- Deveres, avaliações com fatores explicáveis, conceitos O/E/A/P/D/T, boletins, N.O.M./N.I.E.M., turmas
  de N.I.E.M. pela nota exigida do professor; pontos, livro de pontos e Taça; disciplina com descoberta
  por testemunhas e cuidado; biblioteca com Seção Reservada; clubes; cartas; monitoria.
- Avanços longos divididos nos marcos do ano letivo; sete anos até a formatura sem microgerenciamento.
- Narrativa: cenas de aula com a disciplina e o professor reais (a aula da cena é a da frequência);
  ações escritas escolares (estudar tudo, pedir ajuda a um professor, rotina de estudo, tarde com amigos,
  estudar até a prova) resolvidas pelos motores ou com pedido de esclarecimento.
- NPCs estudantes assistem às aulas da mesma grade e recebem notas pelo mesmo cálculo ao fim do ano.
- Página **Hogwarts** com 12 abas (`?aba=`): Visão geral, Disciplinas, Horários, Professores, Turmas,
  Avaliações, Boletim, Biblioteca, Casas, Clubes, Histórico, Configuração.

### Limitações e problemas conhecidos
- Narrador procedural: cenas de aula reaproveitam variantes genéricas com a disciplina e uma fala do
  professor; nada específico por unidade.
- Com dívida de sono, o motor da etapa 4 antecipa o sono e a aula noturna de Astronomia pode virar falta.
- Deveres só avançam com estudo registrado; um ano só de aulas fica perto da exigência, não acima.
- Quem só tira A nos N.O.M.s pode ficar sem turmas de N.I.E.M.
- Notas dos NPCs veteranos tendem a ser altas (contam só as unidades desde o início da escola na
  campanha contra o conhecimento acumulado inteiro); calibração fina fica para a etapa 20.
- Quadribol, combate, especializações, alquimia e economia: etapas 11–16 (time de quadribol aparece
  como indisponível).
- Desempenho medido só em Node (sintético); sem medição em navegador.
- Auditoria de contraste: 5586 telas, 0 problemas.

## Etapa 9 — Autonomia dos NPCs e vida social (v0.9.0)

### Implementado (blocos 9A–9O)
- NPCs com personalidade (24 traços, 15 valores, fases da vida), emoções com meia-vida, necessidades,
  objetivos de esforço (22 modelos), rotinas, decisões por utilidade explicadas, memória e
  conhecimento individual; progressão pelo mesmo motor do protagonista.
- Relações direcionais com 14 dimensões e categorias derivadas, anti-"farm", esfriamento com vínculo
  consolidado, promessas, reconciliação, rivalidade sem inimizade automática, grupos (6 canônicos +
  formados na campanha), rumores com distorção e credibilidade, segredos.
- Romance com bloqueios absolutos de idade, autoridade e família; consentimento pelos sentimentos de
  quem recebe; NPCs podem recusar e o protagonista também.
- Simulação adaptativa (40 detalhados, 400 intermediários, coortes agregadas), diária até 21 dias e
  semanal com dias representativos depois; determinística.
- Efeito borboleta: NPCs que sabem de algo podem agir sozinhos (`npc-action`) e a linha temporal
  registra; campanhas só com o cânone mantêm 0 divergências.
- Narrativa: iniciativas de NPCs viram cenas de aceitar/recusar; ações com alvo mudam relações; o
  narrador recebe só o que o protagonista percebe; falas compostas por voz, humor e relação.
- Página **Relacionamentos** (Pessoas com ficha e ações, Grupos, Promessas, Diário social,
  Configuração) com `?aba=`.

### Limitações e problemas conhecidos
- Só 24 perfis escritos; os demais são estimados. Colegas de turma gerados (3 por casa/ano) são não
  canônicos. A população agregada é só contagem.
- Só três tipos de iniciativa são criados hoje (convite, pedido de ajuda, cobrança); só duas ações
  históricas autônomas.
- Fora da escola só a família está por perto (cartas e visitas: etapas futuras).
- Falas curtas compostas; conversas longas entre NPCs aparecem como acontecimentos.
- 10 000 NPCs sintéticos geram 12 MB de estado (instâncias completas); o jogo real usa ~240 KB por ano.
- Desempenho medido só em Node (testes sintéticos); sem medição em navegador nem em aparelho modesto.
- Auditoria de contraste: 5306 telas, 0 problemas.

## Etapa 8 — Linha temporal dinâmica (v0.8.0)

### Implementado (blocos 8A–8L)
- Três camadas (cânone imutável, campanha, potencial) com o relógio da etapa 4 como única fonte.
- 72 acontecimentos (980–2017), 277 condições, 385 ligações de dependência, 100 consequências,
  6 desfechos alternativos; 8 intervenções e 4 alterações iniciais.
- Efeito borboleta verificado: Sirius inocentado impede o retorno e mantém Cedrico, Sirius,
  Dumbledore e outros com vida; diário destruído impede a Câmara; Cedrico avisado sobrevive; morte
  alternativa de Dumbledore; sem intervenção, 0 divergências até 2020.
- Notícias com atraso por canal, conhecimento do protagonista separado do jogador, comparação com os
  livros opcional; módulo Linha do tempo; decisões históricas na narrativa.

### Limitações e problemas conhecidos
- Detalhe maior em 1991–1998; o resto é agregado. NPCs fora dos acontecimentos ficam para a etapa 9.
- Só 8 intervenções; outras ações ainda não mudam a história. Sem antagonista substituto quando
  Voldemort não volta (a "nova tentativa" depende de um servo).
- A Enciclopédia ainda não reflete o estado da campanha.
- Auditoria de contraste: 5166 telas, 0 problemas.

## Etapa 7 — Lore dos sete livros (v0.7.3-alpha.1)

### Implementado (blocos 7A–7G)
- Biblioteca com 414 verbetes em resumos originais (`src/data/lore/`), ids estáveis, proveniência e
  validação automática (ids únicos, referências resolvidas, famílias, resumos curtos).
- Narrador usa equipe de Hogwarts por ano letivo e a época pública anterior ao início da campanha.
- Enciclopédia com verbetes, categorias e política de fontes.
- Livros de referência importados localmente (Configurações), trechos só para o WebLLM e só de
  livros cujo ano letivo já começou.

### Limitações e problemas conhecidos
- Parte dos nomes de personagens ainda não segue a tradução brasileira (por exemplo "Rubeus" em vez
  de "Rúbeo"); a maioria dos verbetes está marcada como não conferida (só 9 datas conferidas).
- O mundo segue o calendário canônico da equipe de Hogwarts; mudanças feitas pela campanha ainda
  não alteram a biblioteca (fica para as etapas de mundo e NPCs).
- Trechos dos livros só chegam ao WebLLM; o narrador local e o proxy não os usam. Não há chave para
  desligar os trechos além de remover os livros.
- Personalidades detalhadas e comportamento autônomo dos NPCs canônicos ainda não existem.

## Etapa 7.2 — Reformulação do mestre narrativo (v0.7.2-alpha.1)

Detalhes, auditoria, arquitetura e decisões: `docs/ETAPA_07_2.md`. Guias: `docs/CHAPTER_BASED_NARRATIVE.md`,
`docs/LITERARY_NARRATIVE_GUIDELINES.md`, `docs/NARRATIVE_PACING.md`, `docs/MEANINGFUL_DECISIONS.md`.

### Implementado (blocos 7.2A–J)
- **Passagens:** "Continuar a história" / "Próximo" encadeia acontecimentos (`data/narrative/storyBeats.ts`)
  até um ponto de decisão, uma decisão obrigatória da agenda, uma pausa natural ou o limite do ritmo;
  o tempo passa pelo motor temporal (tempo livre, sono, `occupyWith`); nunca escolhe pelo jogador.
- **História de chegada:** Expresso → lago → saguão → **Seleção** (decisão crítica; o motor decide a
  casa uma única vez) → banquete → primeira noite → horários; depois cotidiano escolar (aulas,
  refeições, biblioteca, terrenos, sala comunal, fim de semana) e vida em casa nas férias; decisões
  comuns sorteadas pelo motor (dever copiado, desafio da floresta).
- **Capítulos:** novo capítulo em marcos, toda segunda-feira e quando longo; nunca com decisão
  pendente; corpo integral sem truncamento silencioso; texto corrido do capítulo para leitura.
- **Escolhas:** numeradas, 6 a 20 (padrão 12), sem duração (opcional), riscos só quando relevantes.
- **Tempo natural:** próxima semana, fim de semana, férias, fim do semestre, fim do ano letivo,
  próxima aula/refeição, N minutos…décadas, com ou sem rotinas — sempre pelo motor temporal.
- **Continuidade:** fatos críticos, resumo hierárquico e "não repetir" no contexto do narrador.
- **WebLLM:** passagens reescritas cena a cena em texto corrido, com streaming limpo (sem `<think>`),
  cancelamento e validação; texto local mantido em qualquer falha.
- **Interface:** capítulo como livro, modo leitura (painéis recolhidos, atalhos), preferências de
  leitura (visual v3) e da narrativa por campanha.
- **Compatibilidade:** campanha 3 → 4 / narrativa 1 → 2 com migração automática ao abrir (original
  guardado como anexo e migração registrada); checkpoints migrados na leitura.

### Limitações e problemas conhecidos
- O narrador local tem texto finito: acontecimentos cotidianos repetem variantes ao longo das
  semanas. A extensão "Literário" só é atingida com o WebLLM; o local escreve trechos menores.
- Acontecimentos existem para a chegada a Hogwarts, o cotidiano escolar e a vida em casa. Adultos
  fora da escola e sem família ainda não têm acontecimentos ("nada relevante adiante").
- O cenário "Mais um dia de aula" (meio do ano) não passa pela Seleção e a casa fica indefinida.
- A IA via proxy (provedor pago opcional) reescreve só turnos, não passagens.
- O texto do WebLLM para passagens não foi testado com um modelo real (só respostas simuladas).
- `showRewards`, `showChance`, `stopOnCritical` e `autoMinorActions` existem no formato, mas não
  aparecem nas Configurações porque ainda não mudam nada (decisões críticas sempre param).

### Ponto de retomada
PRs no ramo `claude/project-thread-qqlrud` são mesclados automaticamente (pedido do usuário).
A etapa 8 não foi iniciada.

## Etapa 6 (concluída)

### Implementado
- **6A Estado e cenas:** `state.narrative` opcional e versionado; cenas com local, data, presentes,
  situação e aberturas por cenário inicial; capítulos com corpo integral levado às Memórias; arco
  inicial; recarregar nunca cria cena.
- **6B Escolhas:** 6–12 por preferência, abordagens diferentes, passiva garantida, humor e opções
  incomuns, limitações de etapas futuras, "outras opções".
- **6C Ações:** interpretação local (falas literais, compostas, condicionais, resultado declarado,
  impossíveis, ambíguas, improviso), catálogo de ~50 ações, validação, testes de capacidade pelo
  comando `narrative-resolve` com resultados graduais.
- **6D Reações e consequências:** NPCs por temperamento, recusas, consequências proporcionais,
  decisões/promessas/notas/consequências futuras na memória (mesma transação).
- **6E/6F IA:** contexto com dados não confiáveis separados, instruções versionadas, esquemas com
  limites, validador de consistência e fallback local; proxy opcional (`server/`) sem chaves no
  navegador; configuração e uso em Configurações.
- **6G Tempo:** ações gastam tempo pelo motor temporal; rotinas/projetos pausados pelo comando
  oficial; avanços longos pelo avanço real com cena de transição; idempotência por id de ação.
- **6H Interface:** História jogável, ação livre com modos e rascunho, relatório recolhível,
  regenerar, concluir capítulo; preferências da narrativa por campanha.
- **6I:** 52 testes novos, documentação, versão 0.6.0.

### Limitações e problemas conhecidos
- A IA externa **nunca foi executada contra um modelo real** (sem credenciais); está testada só com
  respostas simuladas. Sem streaming; o cancelamento é por tempo máximo.
- O narrador local tem vocabulário limitado e lugares genéricos; personagens canônicos e lore
  completa são da etapa 7.
- Arcos novos, eventos dramáticos e iniciativas espontâneas de NPCs: etapas 8 e 9. Decisões
  pendentes de cena existem no formato, mas o motor ainda não as cria sozinho.
- O módulo "Conquistas" continua planejado (marcado para a etapa 6 no mapa antigo, fora do escopo
  da especificação desta etapa).
- Testado em Chromium (Playwright) e jsdom; Firefox, Safari e leitores de tela reais não verificados.

### Ponto de retomada
Etapa 6 concluída e com commits locais no ramo `claude/project-thread-qqlrud` (push/PR aguardam
confirmação do usuário). A etapa 7 só começa com autorização explícita.

## Etapa 5 (concluída)

### Implementado
- **5A Banco:** IndexedDB com Dexie 4 (chunk sob demanda), tabelas isoladas por campanha,
  repositório IndexedDB como padrão, migração automática das campanhas das etapas 2–4 do
  localStorage (original guardado, migração registrada).
- **5B Salvamento:** gravação transacional com revisão e soma de verificação, idempotência por
  `operationId`, fila por campanha, diário de operações (interrompidas detectadas), bloqueio entre
  abas (somente leitura nas demais), indicador com 11 estados; salvamentos manuais, checkpoints
  automáticos (criação, avanços > 7 dias, períodos de 30 dias), backups, restauração, ramificação,
  retenção e políticas (livre, checkpoints, permanente, personalizado).
- **5C Transferência e recuperação:** exportação `.wwrpg.json.gz`, importação com limites,
  validação, migração, prévia e conflitos; verificação de integridade; modo de recuperação.
- **5D/5E Memória:** 16 tipos de registro, comandos validados (lista restrita para a IA),
  visibilidade e spoilers, promessas com evidência, fatos com validade, decisões e consequências
  com ligações, objetivos, notas com histórico; arquivo histórico automático a cada gravação.
- **5F/5G:** resumos hierárquicos por regras, linha do tempo paginada, pesquisa com filtros,
  recuperação seletiva de contexto com orçamento e itens obrigatórios (sem IA nesta etapa).
- **5H Interface:** Carregar campanha (cartões), Importar, Recuperação, Salvamentos, Diário e
  Memórias; abas sincronizadas com a URL (Ficha → Identidade, Atributos → Atributos);
  testes, benchmark (`npm run bench:memory`) e auditoria de contraste ampliada.

### Arquivos principais
`services/persistence/*`, `engine/memory/*`, `data/rules/memoryRules.ts`,
`services/validation/persistenceSchemas.ts`, `services/validation/memorySchemas.ts`,
`pages/saves/*`, `pages/records/*`, `pages/menu/ImportPage.tsx`, `pages/menu/RecoveryPage.tsx`,
`hooks/useRouteTab.ts`, `hooks/useAsync.ts`, `bench/memoryBenchmark.ts`, `bench/centuryDataset.ts`,
testes `persistence`, `persistenceAcceptance`, `memory`, `centuryAcceptance`, `savesInterface`.

### Limitações e problemas conhecidos
- Memórias próprias de NPCs, esquecimento e relacionamentos: só estrutura (etapa 9). Capítulos
  narrativos e arcos: estrutura e tela vazia honesta (etapa 6). Objetos: tipo e comando, sem tela.
- Conhecimento mecânico (etapa 3) ainda não gera um registro de memória a cada mudança.
- Checkpoints são instantâneos completos (sem incremental); a prévia de importação mantém o
  arquivo inteiro em memória (limite 64 MB). Sem cache dedicado (não se mostrou necessário).
- Benchmarks medidos em Node com fake-indexeddb (em memória): não equivalem a navegador real nem a
  celular.
- Testado só em Chromium (Playwright) e jsdom. Firefox, Safari, leitores de tela reais e
  aparelhos físicos não verificados.

### Ponto de retomada
Etapa 5 concluída; não há trabalho interrompido. A etapa 6 só começa com autorização explícita.

## Etapa 4 (concluída)

### Implementado
- **4A Calendário e relógio:** minuto inteiro do mundo (anos 1–9999), idade derivada, estações,
  períodos do dia, calendário escolar por ano, relógio na barra superior e no painel de contexto.
- **4B Agenda, rotinas e projetos:** compromissos (criar, editar futuros, confirmar, adiar,
  cancelar), lembretes, rotinas permanentes (diária, dias da semana, semanal, mensal, anual, a cada
  N dias, ciclo de N dias, tempo livre; período letivo/férias/estações), prioridades, conflitos,
  multitarefa, modelos prontos, projetos com etapas e gráfico de esforço.
- **4C Integração com a progressão:** blocos de tempo → comando `time-block`; sono, refeições,
  dívida de sono, fadiga e adaptação; métodos de treino (`define-method`) e sequências de fases
  (`create-method-sequence`) com eficiência pelas etapas, nunca pelo nome.
- **4D Acontecimentos e interrupções:** fila com dependências e visibilidade (oculto, parcial,
  público), paradas por relevância, críticos ocultos com motivo genérico, decisões pendentes.
- **4E Avanços:** por duração, até data, próximo período/acontecimento/atividade/compromisso/
  objetivo; prévia (planejamento × estimativa), confirmação acima de 30 dias, processamento
  agrupado (tolerância 1 %), Worker para avanços longos, progresso, cancelamento e retomada
  após recarga; relatórios e histórico agregado.
- **4F Interface:** páginas Tempo, Calendário (ano, mês, semana, compromissos, lembretes,
  calendário escolar), Rotinas (atuais, modelos, métodos de treino) e Projetos; automação; testes,
  benchmark (`npm run bench:time`) e auditoria de contraste ampliada.

### Arquivos principais
`engine/time/*`, `engine/time/presentation/*`, `engine/scheduler/*`, `data/time/*`,
`data/rules/timeRules.ts`, `services/time/*`, `services/validation/timeSchemas.ts`,
`workers/timeAdvance.worker.ts`, `pages/time/*`, `components/time/*`, `bench/timeBenchmark.ts`,
testes `src/tests/time*.test.ts(x)`.

### Limitações e problemas conhecidos
- NPCs em segundo plano, níveis de simulação intermediário/agregado e atividades compartilhadas
  com resultados individuais: só contratos (etapa 9).
- Transportes mágicos só como catálogo (etapas 14 e 17); aulas e professores na etapa 10;
  sem envelhecimento biológico (etapa 19).
- Pré-requisitos/objetivos de fases de método em texto livre são registro, não verificados pelo
  motor. Não há comando para apagar métodos nem para pausar uma sequência inteira de uma vez.
- Salvamento continuava só no `localStorage` (resolvido na etapa 5).
- Chunk principal: 315,46 kB (103,47 kB gzip); páginas e motor pesado do tempo sob demanda.
- Testado só em Chromium (360–1440 px). Firefox, Safari, leitores de tela reais e aparelhos
  fracos físicos não verificados; os tempos do benchmark são de um servidor Xeon, não de celular.

### Ponto de retomada
Etapa 4 concluída (a etapa 5 foi autorizada e concluída depois).

## Manutenção visual 0.3.1 — contraste e legibilidade (não é uma etapa)

- **Causas encontradas:** tabelas sem herança de cor em alguns navegadores (texto preto);
  tons de estado (perigo, arcano, informação) usados como texto com 3,2–4,3:1; opacidade
  aplicada a textos e a componentes desabilitados (0,4–0,5); placeholder com alfa 70% e
  opacidade padrão do Firefox; bordas de campos com 1,2–1,6:1 (controles quase invisíveis);
  rótulos do gráfico em SVG encolhendo para ~6 px no celular; cores padrão do navegador
  (autopreenchimento, `option`, `mark`, links) sem regra do tema; bronze da Corvinal 4,48:1
  sobre superfícies elevadas.
- **Correção estrutural:** papéis semânticos centralizados em `tokens.css`/`index.css`, regras
  base globais e utilidades padronizadas (ver `docs/ARCHITECTURE.md` → "Sistema de cores e
  contraste"). Regra permanente registrada em `CLAUDE.md`.
- **Verificação:** `contrast.test.ts` (50 testes) + `npm run audit:contrast` (Chromium real).
  Resultados em `docs/TESTS.md`.
- Mecânicas, fórmulas, ranks, campanhas, salvamentos e narrativa **não** foram alterados.

## Etapa 3 (concluída)

### Implementado
- Motor puro em `src/engine/mechanics/` (curva, atributos, modificadores, treino, consolidação,
  conhecimento, experiência, energia/saúde/fadiga, ranks, avaliações, comparação, eventos,
  comandos transacionais e idempotentes, RNG por fluxo, simulação individual/agrupada,
  manutenção, sorte). Regras centralizadas e versionadas em `src/data/rules/mechanicsRules.ts`.
- Campanha v2 com `state.mechanics` e migração v1 → v2 com backup.
- Ficha funcional em 7 abas; barra superior com rank e recursos reais; módulo Atributos.
- Laboratório `/laboratorio` isolado, com Web Worker para simulações longas.
- 81 testes novos (196 no total), E2E Chromium em 4 larguras.

### Arquivos principais
`data/rules/*` (regras, atividades, perfis, talentos, ranks, fixtures fictícias),
`engine/mechanics/*`, `services/validation/{mechanicsSchemas,dateSchema}.ts`,
`services/storage/campaignMigrations.ts`, `services/lab/simulationRunner.ts`,
`workers/simulation.worker.ts`, `components/mechanics/*`, `pages/campaign/CharacterSheetPage.tsx`,
`pages/lab/LabPage.tsx`, testes `mechanics*.test.ts(x)` e `mechanicsHelpers.ts`.

### Limitações e problemas conhecidos
- Ainda não há passagem de tempo jogável: treinar, descansar e consolidar existem no motor e no
  laboratório, mas a campanha só recebe operações quando o calendário/rotinas (etapa 4) e o
  mestre (etapa 6) existirem. A ficha mostra o estado inicial até lá.
- Balanceamento: Afinidade mágica cresce pouco em todos os perfis; Sorte só muda por eventos;
  perfis são calibração matemática (ver `docs/BALANCING.md` §10).
- Ações mágicas são genéricas de teste (grimório real: etapa 11); combate não existe (etapa 12).
- Requisitos qualitativos S+ dependem de evidências que só sistemas futuros registrarão.
- Chunk principal subiu de 420 kB para 460 kB (147 kB gzip): a barra superior calcula rank e
  recursos com o núcleo do motor; comandos, laboratório e migração carregam sob demanda.
- Firefox, Safari, leitores de tela reais e aparelhos fracos físicos não verificados.

### O que a etapa 4 precisará
- Emitir `rest`, `train`, `consolidate` e `inactivity` a partir das rotinas e do calendário via
  `useCampaignStore.dispatch` (nunca alterar `state.mechanics` diretamente).
- Usar `simulateProfile`/`progressCharacter` para saltos de tempo e NPCs em segundo plano.
- Passar a data do mundo em `EngineContext.worldDate` (já gravada em eventos e instantâneos).

---

## Etapa 2 (concluída)

### Implementado
- Assistente de 10 seções com prévia, rascunho automático (localStorage, agrupado + flush em
  pagehide), recuperação/descarte/substituição, gerador por semente com bloqueios, revisão
  classificada e criação real da campanha persistida (ver CHANGELOG 0.2.0).
- Painel `/campanha` lê a campanha real (barra superior, prólogo, família, ambições, época);
  "Continuar campanha" após recarregar; "Abrir" em Carregar campanha; módulo Ficha de personagem.
- Modo econômico (preferências v2 com migração v1→v2).

### Arquivos principais
`types/creationEnums.ts`, `services/validation/creationSchemas.ts`, `data/creation/*`,
`engine/creation/*`, `services/storage/{campaignRepository,draftStorage,portraitStore,safeStorage}.ts`,
`stores/{creationStore,campaignStore}.ts`, `pages/creation/**`, `pages/campaign/CharacterSheetPage.tsx`,
`components/forms/*`, `components/character/CharacterSheetView.tsx`, testes `creationEngine` e `creationFlow`.

### Limitações e problemas conhecidos
- Persistência mínima em localStorage (≈5 MB por origem); sem slots, exportação, importação ou
  migrações de campanha (etapa 5). Uma campanha com formato futuro é recusada, não migrada.
- Retratos: só "brasão com iniciais", imagem importada ou nenhum; não há galeria de retratos
  locais prontos. Importação de imagem não foi testada em navegador real.
- Contexto político/institucional detalhado das épocas fica para a etapa 7 (só marcos datados).
- Sem efeito mecânico de talentos, afinidades, potencial e regras avançadas (etapas indicadas na UI).
- Chunk principal subiu de 370 kB para 420 kB (134 kB gzip): schemas Zod e motor de exibição da
  campanha carregam no início para restaurar a última campanha.
- Firefox, Safari e leitores de tela reais não verificados.

### O que a etapa 3 precisará
- Fórmulas de progressão por atributo usando `potential.tier`/`customCeiling`, `rules.progression`
  e retornos decrescentes (nunca exponencial); ranks.
- Efeitos de `exceptional-memory` e `exceptional-reserve` (marcados `pending-stage-3`).
- Recursos (saúde, reserva, fadiga) hoje exibidos como "—" na campanha real.

---

## Etapa 1 (concluída)

## Implementado

- Estrutura modular (interface, estado, motor, persistência, dados) — ver `docs/ARCHITECTURE.md`.
- Menu principal com todas as opções; "Continuar campanha" desabilitado sem campanha.
- Nova campanha → tela introdutória informando a etapa 2.
- Carregar campanha → estado vazio real (repositório honesto, sempre vazio até a etapa 5).
- Importar salvamento → modal de indisponibilidade (etapa 5).
- Enciclopédia → estrutura inicial (categorias, busca, política de fontes), sem verbetes.
- Configurações funcionais e persistentes (localStorage versionado + Zod).
- Créditos e aviso legal de projeto de fã.
- "Explorar interface" → `/demo`, painel completo com dados ilustrativos, sem salvamento.
- `/campanha` → painel real; sem campanha mostra "—" e estados vazios.
- Barra superior, navegação lateral recolhível (modo trilho), painel contextual com 9 seções
  recolhíveis, drawers em celular, painel contextual em drawer abaixo de 1280 px.
- Componentes narrativos, escolhas (rótulos, risco, tempo, requisitos, irreversível com
  confirmação) e ação personalizada (contador, Ctrl+Enter, carregamento, erro, anti-duplicação).
- Páginas informativas para os 28 módulos futuros, com etapa prevista.
- Temas: Arcano, Grifinória, Sonserina, Corvinal, Lufa-Lufa (apenas visuais).
- Acessibilidade: link "Pular para o conteúdo", foco visível, diálogos com foco preso,
  Escape, rótulos ARIA, estados por texto + ícone, movimento reduzido.

## Pendente (por etapa)

Tudo o que consta em `docs/ROADMAP.md` a partir da etapa 2. Em particular, ainda **não**
existiam (na etapa 1): criação de personagem, atributos, calendário, salvamento de campanhas, resolução de
escolhas, banco de lore, NPCs autônomos, economia, combate, IA.

## Arquivos relevantes

- Rotas: `src/app/router.tsx`
- Painel: `src/components/layout/GameLayout.tsx`, `TopBar.tsx`, `ContextPanel.tsx`
- Navegação/módulos: `src/data/navigation/modules.ts`, `src/components/navigation/SidebarNav.tsx`
- Narrativa: `src/components/narrative/*`, regras em `src/engine/narrative/*`
- Demonstração: `src/data/demo/*`, `src/hooks/useGameViewModel.ts`
- Preferências: `src/services/validation/preferencesSchema.ts`, `src/services/storage/preferencesStorage.ts`, `src/stores/settingsStore.ts`
- Contratos: `src/types/domain.ts`, `src/types/view.ts`
- Tokens: `src/styles/tokens.css`, `src/styles/index.css`

## Decisões técnicas

- **Vite 7 / Vitest 5 / Zod 4** em vez das versões anteriores: as anteriores tinham
  vulnerabilidades conhecidas (`npm audit`). Resultado atual: 0 vulnerabilidades.
- **ESLint 9** (não 10): `eslint-plugin-jsx-a11y` ainda não declara suporte ao 10.
- **Dexie.js e Recharts não instalados** ainda, para evitar dependências sem uso; entram nas
  etapas 5 e de estatísticas.
- **Fontes via @fontsource** (arquivos locais no build); só o subconjunto latin.
- **URL como fonte de verdade da página ativa** (não duplicada em store).
- **Demonstração separada por rota** (`/demo` × `/campanha`) e por dados (`data/demo`).
- **Lora** para o texto narrativo longo (serifada de alta legibilidade), **Inter** para interface,
  **Cinzel** para títulos, **Cormorant Garamond** para nomes e elementos literários.
- Modal/Drawer próprios (sem `<dialog>` nativo) para foco preso testável no jsdom.

## Problemas conhecidos

- Chunk principal de 370 kB (116 kB gzip), em boa parte Zod e ícones. Aceitável agora;
  avaliar `zod/mini` ou carregar a validação sob demanda se crescer.
- A tabulação passa pelo `<body>` ao final da página no Chromium (comportamento padrão do
  navegador, não é armadilha de foco).
- Verificação com leitores de tela reais, Firefox e Safari ainda não foi feita.
- O projeto não está sob controle de versão Git neste ambiente.

## Etapa 7 (em andamento, pausada a pedido do usuário)

- Último bloco concluído: 7A (esquemas `services/validation/loreSchemas.ts`, tipos `types/lore.ts`,
  construtores `data/lore/build.ts`, fontes `data/lore/sources.ts`).
- Em andamento: 7B — personagens em `data/lore/characters/` (students, staff, adults, others).
  Arquivos ainda não ligados ao app nem testados (só verificação de tipos).
- Pendente: 7C–7I (geografia, história, famílias, magia, integração narrativa, enciclopédia, testes, docs).
- Próximo passo exato: criar `data/lore/characters/index.ts` + motor `engine/lore/*` e o teste de validação da biblioteca.

## Etapa 7.1 — WebLLM como motor principal (v0.7.1-alpha.1 a alpha.3)

Implementado: protótipo `/laboratorio/webllm` (compatibilidade, gerenciador de modelos, bateria de 7
testes com relatório JSON), worker e cliente do motor, cache e exclusão de modelos, adaptador
WebLLM no mestre narrativo com contexto compacto e reparo de JSON, configuração do provedor no
formato 2 (padrão WebLLM sem modelo) com migração, gerenciador nas Configurações. Ver
`docs/ETAPA_07_1.md`.

Pendente:
- O usuário rodar o protótipo no próprio navegador e exportar relatórios → relatório comparativo e
  escolha dos modelos de cada perfil. Nenhum benchmark foi executado aqui (sem GPU; Hugging Face
  bloqueado pela rede do contêiner).
- Licenças dos modelos: conferir nos cartões do Hugging Face.
- Ligar a preferência de cânone ao contexto do WebLLM (memória ligada em 0.7.1-alpha.2).
- Provedores OpenAI, Gemini, Groq, OpenRouter, Ollama e modo manual: aguardam o texto original da
  especificação da etapa 7.1 (só a "alteração oficial" foi recebida).
- O download não funciona dentro do artifact do claude.ai: a CSP da página bloqueia huggingface.co
  e raw.githubusercontent.com (causa real do "Download indisponível"). Usar `npm run dev` local.
- Download e inferência reais ainda não testados (sem GPU e Hugging Face bloqueado no contêiner):
  roteiro em `docs/ETAPA_07_1.md` → "Testes a fazer no computador do usuário".

### Versão independente (v0.7.1-alpha.4)
A CSP que bloqueia o download é da visualização do Claude; o RPG não define CSP. Preparados: execução
local no Windows (`INICIAR-RPG.bat`, `npm run local`), GitHub Pages (`npm run build:pages`, `404.html`,
workflow manual), aviso de ambiente restrito no gerenciador de modelos e exportação pela capacidade
`downloads` na visualização do Claude. Instruções: `docs/EXECUTAR_FORA_DO_CLAUDE.md`. Pendente:
ativar o Pages (Settings → Pages → GitHub Actions) e rodar o workflow; testes reais de download e
inferência no computador do usuário.

### Correção do download (v0.7.1-alpha.3)
Sondagem dos arquivos oficiais antes do download, causa precisa (CSP, 403, 404, rede/CORS, falha no
meio do download, cota, shader-f16, worker), "Tentar novamente", fallback do worker para a thread
principal, alternativas q4f32_1 sem download automático e teste de geração em português. Saves e
cache preservados; sem APIs pagas. A etapa 8 não foi iniciada.

Problemas conhecidos: um teste de interface da etapa 4 (`/demo/tempo`) falhou uma vez por tempo
quando a suíte rodou junto com a auditoria de contraste; passa isolado e na suíte sozinha. A
instabilidade do teste da História (parte 1) foi corrigida na parte 2.

A etapa 7 (biblioteca canônica) continua pausada no ponto descrito acima.
