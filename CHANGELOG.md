# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.10.0] — 2026-12-04 — Etapa 10: Hogwarts como instituição viva

Campanhas anteriores abrem sem migração: a escola é criada na primeira sincronização, na data atual, e
anos anteriores ficam "sem registro". Novo campo opcional `state.school` (versão própria 1).

### Adicionado
- Dados escolares (`src/data/school/`): 13 disciplinas, 4 casas, 18 perfis de professores, regulamento
  com 16 regras, 24 lugares, 30 livros, 8 clubes, carreiras, cartas e eventos; currículo com 222 unidades
  em 75 pares disciplina/ano, com pré-requisitos.
- Motor escolar puro (`src/engine/school/`): grade horária por pares de casas, instituição na data
  corrigida pela linha temporal, Chapéu Seletor pela personalidade, aprendizado por unidade com
  distribuição exata do ganho real, avaliações explicáveis, pontos e Taça, disciplina, biblioteca com
  Seção Reservada, simulação do ano letivo (frequência, deveres, provas, boletins, N.O.M./N.I.E.M.,
  monitoria, cartas, notas dos colegas).
- Comandos escolares (`executeSchoolCommand`, `useCampaignStore.dispatchSchool`) idempotentes e
  validados; a IA só consulta.
- Aulas como rotinas permanentes; provas e detenções como compromissos; avanços longos divididos nos
  marcos do ano letivo.
- Narrativa: cenas de aula com disciplina e professor reais; ações escritas escolares.
- Página **Hogwarts** com 12 abas (`/campanha/hogwarts?aba=`); módulo disponível na navegação.
- Guias: `ETAPA_10`, `EDUCATION_SYSTEM`, `HOGWARTS_SYSTEM`, `ACADEMIC_CURRICULUM`, `ACADEMIC_SUBJECTS`,
  `ACADEMIC_KNOWLEDGE`, `TEACHING_SYSTEM`, `SCHOOL_CALENDAR`, `SCHOOL_SCHEDULE`, `STUDY_METHODS`,
  `SCHOOL_LIBRARY`, `ACADEMIC_ASSESSMENTS`, `OWLS_AND_NEWTS`, `HOUSE_POINTS`, `SCHOOL_DISCIPLINE`,
  `SCHOOL_CLUBS`, `SCHOOL_SIMULATION`; `BALANCING.md` §17.
- Testes: `schoolAcceptance` (31), `schoolInterface` (6), `schoolCalibration` (1), `schoolPerformance` (2).

### Alterado
- NPCs estudantes assistem às aulas da grade real (ano e casa), inclusive nos avanços longos (antes, um
  rodízio fixo podia cair sempre no mesmo assunto).
- Esperas e cenas de aula na narrativa passam o tempo pelas rotinas quando cobrem uma aula.
- Teste do menu lateral usa outro módulo planejado (Hogwarts agora está disponível).

## [0.9.0] — 2026-12-04 — Etapa 09: autonomia dos NPCs, personalidades, vida social e relacionamentos dinâmicos

Campanhas anteriores abrem sem migração: a vida social é criada na primeira sincronização, na data
atual, sem passado inventado. Novo campo opcional `state.social` (versão própria 1); a decisão
narrativa ganhou o tipo `social` e a linha temporal o comando `npc-action` (aditivos).

### Adicionado
- Vocabulário e perfis: 24 traços, 15 valores, 16 emoções, 10 necessidades, 14 dimensões de relação,
  15 categorias; 24 perfis de personalidade e voz escritos e perfil básico estimado para os demais.
- Motor social puro (`src/engine/npc/`): personalidade por fase da vida, emoções, necessidades,
  decisões por utilidade com sorteio entre as melhores e explicação, objetivos de esforço, rotinas,
  progressão pelo motor das etapas 3/4, relações direcionais, romance com bloqueios absolutos,
  memória, conhecimento individual, rumores, segredos, promessas, grupos e simulação adaptativa.
- Comandos sociais (`executeSocialCommand`) idempotentes e validados; a IA só consulta.
- Ações históricas autônomas de NPCs (`npc-action`) ligadas ao conhecimento individual.
- Narrativa: iniciativas de NPCs como cenas de aceitar/recusar, ações com alvo mudam relações,
  falas compostas (`composeLine`) e contexto percebido para o narrador (`relacoes_percebidas`).
- Módulo **Relacionamentos** (Pessoas com ficha e ações, Grupos, Promessas, Diário social, Configuração).
- Documentação: `ETAPA_09`, `NPC_AUTONOMY`, `NPC_PERSONALITY`, `NPC_DECISION_ENGINE`, `NPC_GOALS`,
  `NPC_SIMULATION`, `NPC_MEMORY`, `NPC_KNOWLEDGE`, `SOCIAL_GRAPH`, `RELATIONSHIP_SYSTEM`,
  `ROMANCE_SYSTEM`, `SOCIAL_GROUPS`, `RUMOR_PROPAGATION`, `DIALOGUE_SYSTEM`, `NPC_PROGRESSION`;
  `BALANCING` §16.
- Testes: `socialAcceptance` (32), `socialInterface` (5), `socialPerformance` (6).

### Alterado
- A loja sincroniza a vida social depois da história (`withHistory`); `dispatchSocial` grava ações sociais.
- Passagens oferecem iniciativas sociais depois de notícias e oportunidades históricas; elenco de cena
  aceita pessoas fora da lista fixa (`cast`).
- Módulo "Relacionamentos" deixa de ser planejado; auditoria de contraste cobre a nova página.

## [0.8.0] — 2026-12-04 — Etapa 08: linha temporal dinâmica, efeito borboleta e história alternativa

Campanhas anteriores abrem sem migração: a história é criada na primeira sincronização, pela data de
início, sem inventar nada. Novo campo opcional `state.history` (versão própria 1); a decisão
narrativa ganhou o tipo `historical` (aditivo).

### Adicionado
- Biblioteca histórica com 72 acontecimentos de 980 a 2017 (63 dos livros, 2 complementares, 7
  originais), 51 pessoas acompanhadas, 9 objetos únicos, 5 objetivos persistentes, 8 intervenções e
  4 alterações iniciais, em resumos originais (`src/data/history/`).
- Motor causal puro (`src/engine/history/`): condições com permanência, índice de dependências
  (385 ligações), fila de reavaliação, sorteios determinísticos, consequências atrasadas, notícias
  com atraso por canal, divergências e memória causal, validação das definições.
- Comandos da linha temporal com idempotência, validação de esquema e limites para a IA.
- Notícias viram cenas e memória histórica; oportunidades reais viram decisões "agir × deixar
  passar" resolvidas pelo motor; o narrador com IA recebe só a história conhecida.
- Módulo **Linha do tempo**: acontecimentos (filtros, paginação), mudanças, causas, comparação com
  os livros (desligada por padrão, com aviso de spoiler) e configuração (modo, conhecimento prévio,
  variação natural, acontecimentos originais, alterações iniciais).
- Documentação: `ETAPA_08`, `HISTORICAL_TIMELINE`, `HISTORICAL_EVENT_SCHEMA`, `CAUSALITY_ENGINE`,
  `BUTTERFLY_EFFECT`, `TIMELINE_DIVERGENCE`, `ALTERNATE_HISTORY`, `HISTORICAL_VISIBILITY`,
  `HISTORICAL_SIMULATION`; `BALANCING` §15.
- Testes: `historyTimeline` (29), `historyPerformance` (1), `historyNarrative` (5), `historyInterface` (3).

### Alterado
- A loja sincroniza a história depois de turnos, continuações, treino/descanso diretos e avanços.
- Menu principal: etapa 08/20.

## [0.7.3-alpha.1] — 2026-12-04 — Etapa 07 (lore): biblioteca dos sete livros

Nenhum formato de campanha mudou; saves antigos abrem sem migração.

### Adicionado
- Biblioteca de lore com 414 verbetes em resumos originais (personagens, lugares, instituições,
  organizações, famílias, acontecimentos 1943–1998, disciplinas, feitiços, poções, ingredientes,
  criaturas, animais com nome, objetos, vassouras, cultura), nomes da tradução brasileira e
  proveniência por verbete (`src/data/lore/`).
- Narrador usa o cânone por data: equipe de Hogwarts do ano letivo nas cenas e "época" com fatos
  públicos anteriores ao início da campanha, sem segredos nem spoilers (`engine/lore/canon.ts`).
- Enciclopédia com pesquisa, categorias e detalhe dos verbetes; dentro da campanha esconde o futuro.
- Configurações → Livros de referência: o jogador importa os próprios `.txt` dos livros; o texto fica
  só no IndexedDB deste navegador, fora de saves e exportações. O WebLLM recebe trechos curtos de
  livros cujo ano letivo já começou (`engine/reference/`, `services/reference/`).
- Testes: `loreLibrary` (7), `loreCanon` (6), `encyclopediaLore` (2), `referenceBooks` (8),
  `referenceBooksUi` (1).

### Alterado
- Instruções do mestre 0.7.3-1 (regra 10: época e trechos como referência, sem copiar nem antecipar).
- A compactação do contexto descarta primeiro trechos dos livros e depois a época.
- Teste da História jogável espera a gravação da escolha anterior terminar antes da ação livre.

## [0.7.2-alpha.1] — 2026-12-04 — Etapa 07.2: mestre narrativo por capítulos

Campanhas antigas são migradas ao abrir (narrativa 1 → 2, campanha 3 → 4), com o original guardado
como anexo. Nada já escrito é reescrito.

### Adicionado
- Passagens: "Continuar a história" / "Próximo" encadeia acontecimentos até um ponto de decisão,
  uma decisão obrigatória da agenda, uma pausa natural ou o limite do ritmo, passando o tempo pelo
  motor temporal (`engine/narrative/passage.ts`, `data/narrative/storyBeats.ts`).
- Chegada a Hogwarts (Expresso, lago, saguão, Seleção, banquete, primeira noite, horários),
  cotidiano escolar, fins de semana e vida em casa.
- Seleção das casas como decisão crítica: o jogador pede, o motor decide (pesos e sorteio
  persistido), uma única vez. Decisões comuns sorteadas no cotidiano.
- Comandos naturais de tempo: próxima semana, fim de semana, férias, fim do semestre/ano letivo,
  próxima aula/refeição, N minutos a décadas, com ou sem rotinas.
- Continuidade no contexto do narrador: fatos críticos, resumo hierárquico, "não repetir".
- WebLLM reescreve passagens cena a cena com streaming de texto simples (sem `<think>`), botão
  "Parar" e validação (`checkPassageText`); texto local em qualquer falha.
- Capítulo como livro (`ChapterBook`), modo leitura com atalhos, preferências de leitura
  (entrelinha, largura, esconder mecânica; preferências visuais v3) e preferências da narrativa
  (modo, relatórios, continuar sozinho, parar em decisões, duração, streaming).
- Guias: `CHAPTER_BASED_NARRATIVE.md`, `LITERARY_NARRATIVE_GUIDELINES.md`, `NARRATIVE_PACING.md`,
  `MEANINGFUL_DECISIONS.md`; `ETAPA_07_2.md` com auditoria e progresso.
- 22 testes novos (cenário de aceitação "Nico Fieldcamp", só em teste).

### Alterado
- Escolhas numeradas, 6 a 20 (padrão 12), sem duração por padrão.
- Capítulos novos em marcos, toda segunda-feira na rotina escolar e quando longos; nunca com
  decisão pendente.
- Instruções do mestre 0.7.2-1 (`PASSAGE_TASK`, regras 8–10).

### Limitações
- Narrador local com variantes finitas; "Literário" só com WebLLM; WebLLM em passagens não testado
  com modelo real; adultos sem família ainda sem acontecimentos; proxy reescreve só turnos.

## [0.7.1-alpha.4] — 2026-12-03 — Etapa 07.1: versão independente (fora do Claude)

A política de segurança que bloqueia o download é da visualização do Claude, não do RPG (que não
define CSP). Sem mudança no formato das campanhas, da configuração ou do cache.

### Adicionado
- Aviso "Download de modelos só na versão independente" no gerenciador de modelos quando o jogo está
  na visualização do Claude (detectada pelo endereço e pelo build do artifact), sem contornar a CSP.
- `INICIAR-RPG.bat` (Windows: instala na primeira vez e abre http://localhost:5173) e `npm run local`.
- GitHub Pages: `npm run build:pages` (`/rpg-HP/`), `404.html` para endereços diretos, `.nojekyll`
  e workflow `.github/workflows/pages.yml` (manual ou em push na `main`).
- Roteador com `basename` vindo do `--base` do Vite; workers e assets conferidos sob `/rpg-HP/`.
- Exportação na visualização do Claude pela capacidade oficial `downloads` (arquivo `.json`, com
  confirmação); na versão independente continua o download comum.
- `docs/EXECUTAR_FORA_DO_CLAUDE.md`: Windows + Chrome, GitHub Pages, origens necessárias e como
  levar campanhas entre os dois ambientes.

### Corrigido
- O teste do menu principal esperava a versão antiga depois da subida para 0.7.1-alpha.3 (a versão
  alpha.3 foi enviada com esse teste falhando).

 — 2026-12-03 — Etapa 07.1: correção do download de modelos WebLLM

Causa do "Download indisponível": a política de segurança (CSP `connect-src`) do artifact do
claude.ai bloqueia huggingface.co e raw.githubusercontent.com. Sem mudança no formato das
campanhas, da configuração ou do cache.

### Adicionado
- Sondagem dos arquivos oficiais do modelo (manifesto, configuração, biblioteca wasm) antes do
  download, com tamanho real e causa precisa em português (CSP, HTTP 403, 404, outro status,
  rede/CORS).
- Botão "Tentar novamente" depois de qualquer falha; o diálogo de download só abre com os arquivos
  acessíveis.
- Fallback para `MLCEngine` na thread principal quando o worker não inicia; o estado informa o modo.
- Alternativas `q4f32_1` (Qwen3 0,6B/1,7B/4B, Llama 3.2 1B) para adaptadores sem shader-f16, sem
  download automático.
- "Testar geração em português" com o modelo carregado (tempo e tokens/s reais).
- Auditoria de contraste cobre o diálogo de download e a mensagem de erro de acesso.

### Corrigido
- A mensagem genérica "indisponível" e "Falha do WebLLM: TypeError…" viraram causas precisas
  (incluindo arquivo que não pôde ir para o cache no meio do download).

## [0.7.1-alpha.2] — 2026-12-03 — Etapa 07.1 (parte 2): memórias no contexto do WebLLM

### Adicionado
- Com "Usar memórias da campanha" ligado, o narrador WebLLM recebe as memórias relevantes pela
  recuperação seletiva da etapa 5 (presentes, assunto, pendências obrigatórias, sem segredos),
  limitadas pelo nível de consumo e marcadas como dados não confiáveis. Só para o modelo local:
  o proxy continua sem enviar memórias.

## [0.7.1-alpha.1] — 2026-12-03 — Etapa 07.1 (parte 1): WebLLM como motor principal

Protótipo e integração inicial. Campanhas sem mudança de formato. Configuração do provedor no
formato 2 (`wwrpg:narrative-provider:v2`, migrada do formato 1, que fica como backup). Regras de
progressão, tempo, memória e narrativa inalteradas; novas regras de contexto em
`WEBLLM_RULES_VERSION` 0.7.1-1.

### Adicionado
- Dependência `@mlc-ai/web-llm` 0.2.89 (versão exata), carregada só sob demanda em chunk próprio.
- Protótipo isolado em `/laboratorio/webllm`: relatório de compatibilidade (WebGPU, contexto
  seguro, adaptador, limites, shader-f16, memória e cota informadas pelo navegador, com veredito
  e motivos), gerenciador de modelos e bateria de 7 testes com métricas reais do WebLLM, nota
  humana e exportação do relatório em JSON.
- Dez candidatos com ids reais do catálogo oficial, em perfis Leve, Equilibrado e Avançado;
  licenças anotadas como "verificar no cartão do modelo".
- Worker de inferência (`WebWorkerMLCEngineHandler`) e cliente com um modelo por vez, progresso,
  cancelamento, fila de gerações, interrupção, liberação de memória e recuperação de perda do
  dispositivo WebGPU.
- Gerenciador de modelos (protótipo e Configurações): requisitos, tamanho real do download sob
  pedido, download só com confirmação, progresso, cancelar, cache, excluir (sem tocar em saves),
  trocar e liberar memória; pedido de armazenamento persistente.
- `WebLLMProviderAdapter`: mesmo contrato do proxy, contexto compactado com fatos críticos
  preservados, JSON mode com esquema, um reparo, recusa de respostas truncadas ou repetitivas;
  validação final pelo `checkNarration` da etapa 6.
- Configurações: WebLLM como opção preferida, detalhe, consumo, contexto de NPCs, preferências de
  memória e cânone; download automático e chamadas pagas automáticas sempre desligados.
- Documentação: `WEBLLM_INTEGRATION.md`, `ETAPA_07_1.md`, `AI_PROVIDERS.md`,
  `AI_CONFIGURATION.md`, `AI_TESTING.md`; `BALANCING.md` §13.

### Alterado
- Provedor padrão: `webllm` sem modelo (comportamento idêntico ao narrador local até o jogador
  carregar um modelo).

### Pendente
- Medições reais no navegador do usuário e relatório comparativo; escolha do modelo final.
- Ligação das preferências de memória e cânone ao contexto; provedores OpenAI, Gemini, Groq,
  OpenRouter, Ollama e modo manual (aguardam a especificação original da 7.1).

## [0.6.0] — 2026-12-03 — Etapa 06: mestre narrativo, capítulos e liberdade de ação

Regras narrativas `NARRATIVE_RULES_VERSION` 0.6.0, estado narrativo `NARRATIVE_SCHEMA_VERSION` 1,
instruções do mestre 0.6.0-1. Campanha continua `schemaVersion` 3 (campo `state.narrative` opcional:
saves antigos abrem sem migração). Regras de progressão, tempo e memória inalteradas.

### Adicionado
- História jogável na campanha real: começar a história, cena com local, data, presentes e
  situação; narração, falas de NPC, falas do protagonista e avisos do mestre distinguidos; relatório
  mecânico recolhível; regenerar descrição (resultado intacto); outras opções; próxima cena;
  concluir capítulo (texto integral nas Memórias).
- Escolhas variadas (6–12 por preferência, uma por abordagem, passiva garantida, humor e opções
  incomuns, limitações de etapas futuras, riscos só quando conhecidos).
- Ação livre com modos automático, ação, fala e pedido ao mestre; rascunho preservado por campanha.
- Interpretação local: falas literais, ações compostas e condicionais, resultado declarado como
  objetivo, declarações impossíveis, ambiguidade com pergunta, improviso.
- Catálogo de ~50 ações; validação (presença, ocupação, decisão obrigatória, exaustão); testes de
  capacidade pelo novo comando de motor `narrative-resolve` com resultados graduais.
- Reações de NPCs por temperamento, recusas, consequências proporcionais; decisões, promessas,
  notas e consequências futuras registradas na memória na mesma transação do estado.
- Tempo pelo motor temporal (`occupyWith`), pausar/retomar rotinas e projetos, avanços longos pelo
  avanço real com cena de transição.
- Preferências narrativas por campanha em Configurações; seção do provedor (narrador local padrão;
  IA externa opcional via proxy, sem chaves no navegador, limite por sessão, uso informado).
- Camada de IA: pacote de contexto com dados não confiáveis separados, instruções versionadas,
  esquemas com limites, validador de consistência e fallback local; proxy opcional em `server/`.
- Documentos: NARRATIVE_SYSTEM, CHOICE_SYSTEM, ACTION_RESOLUTION, AI_INTEGRATION,
  NARRATIVE_PROMPTS, NARRATIVE_CONSISTENCY; BALANCING §12.
- 52 testes novos (motor, loja com IndexedDB, interface, IA simulada, aceitação e 200 turnos).

### Alterado
- Promessas: decisões registradas também valem como evidência de cumprimento.
- "Inteligência artificial" saiu da lista "Em breve" das Configurações; módulo História disponível.
- `.gitignore` ignora `.env`; ESLint ignora `server/`.

### Não feito / limitações
- Integração com modelo real não executada (sem credenciais); sem streaming de texto.
- Arcos novos, eventos dramáticos e iniciativas espontâneas de NPCs: etapas 8 e 9.

## [0.5.0] — 2026-12-03 — Etapa 05: salvamento, memória persistente e histórico completo

Banco IndexedDB `DB_SCHEMA_VERSION` 1, memória `MEMORY_SCHEMA_VERSION` 1, regras de memória
`MEMORY_RULES_VERSION` 0.5.0, exportação `wwrpg-campaign` v1. Campanha continua `schemaVersion` 3;
regras de progressão e do tempo inalteradas.

### Adicionado
- Persistência em IndexedDB (Dexie 4, carregado sob demanda): campanhas isoladas por chave
  composta, estado confirmado com revisão e soma de verificação, gravação transacional e
  idempotente, fila por campanha, diário de operações e detecção de operações interrompidas.
- Várias abas: bloqueio por campanha (Web Locks), somente leitura nas demais, conflito por revisão
  em vez de sobrescrever, sincronização por BroadcastChannel.
- Indicador de salvamento com 11 estados reais (inclusive falha, conflito e recuperação).
- Salvamentos manuais com nome e descrição; checkpoints automáticos (criação, antes/depois de
  avanços > 7 dias, a cada 30 dias do mundo); backups antes de restaurar/importar/migrar;
  restauração; ramificação; fixar, renomear, verificar, excluir; retenção por política.
- Políticas pela regra "Salvamento" da criação: livre, checkpoints (5 restaurações), permanente
  (sem retorno voluntário) e personalizado.
- Exportação (`.wwrpg.json.gz`, gzip nativo) e importação com limites, validação, migração,
  prévia e escolha nova/cópia/substituir (com backup); recusa de credenciais e de versões futuras.
- Migração automática das campanhas das etapas 2–4 do localStorage para o IndexedDB, com o original
  guardado e registro da migração.
- Verificação de integridade, modo de recuperação (`/recuperacao/:id`) com diagnóstico,
  restauração técnica, nova tentativa de migração e exportação de diagnóstico.
- Uso do armazenamento (estimativa, armazenamento persistente, uso por campanha).
- Memória persistente (`engine/memory/*`): 16 tipos de registro, comandos validados e idempotentes,
  lista restrita para a futura IA, visibilidade (7 níveis, 5 observadores, spoilers), promessas com
  evidência, fatos com validade temporal e contradições, decisões/consequências com ligações
  causais, objetivos do jogador, notas do jogador e do personagem com histórico de alterações.
- Arquivo histórico automático: acontecimentos, ranks, conquistas, projetos e compromissos saem do
  estado confirmado para a memória permanente a cada gravação.
- Resumos hierárquicos por regras com agregação de atividades repetitivas; linha do tempo
  paginada por dia/mês/ano/década/arco; pesquisa por palavras com filtros.
- Recuperação seletiva de contexto para o futuro mestre narrativo: pontuação explicável, itens
  obrigatórios, diversidade, orçamento com estimativa declarada e textos marcados `untrusted`.
- Páginas: Carregar campanha (cartões com metadados e "Mais ações"), Importar, Recuperação,
  Salvamentos (estado atual, pontos, backups, armazenamento, campanhas), Diário (linha do tempo,
  capítulos, anotações, resumos, pesquisa) e Memórias (recentes, importantes, pessoas, promessas,
  compromissos, objetivos, projetos, descobertas, acontecimentos, anotações).
- Abas sincronizadas com a URL (`?aba=`) em Ficha, Salvamentos, Diário, Memórias e Tempo.
- `npm run bench:memory`; dados simulados de cem anos marcados (`bench/centuryDataset.ts`).

### Alterado
- "Ficha de personagem" abre a aba **Identidade** e "Atributos" abre a aba **Atributos** (§109).
- "Importar salvamento" no menu abre a importação real (antes: aviso de etapa futura).
- Diário e Salvamentos passaram de "planejado/parcial" para disponíveis; novo módulo Memórias.
- `campaignStore.close()` é assíncrono; novos `flush()` e `reloadFromStorage()`.

### Corrigido
- Comandos de memória sem `tags` perdiam os campos comuns (erro de validação em `at`).
- Pesquisa no histórico: `distinct()` em índice multiEntry trocado por chaves + `bulkGet`
  (≈ 20× mais rápida em 10 000 registros, medido).
- Texto de anotação duplicado no detalhe do registro.

## [0.4.0] — 2026-12-03 — Etapa 04: calendário, passagem do tempo e rotinas permanentes

`TIME_RULES_VERSION` 0.4.0; regras de progressão (etapa 3) inalteradas. Campanha `schemaVersion` 3
com `state.time` (migração v2 → v3 com cópia de segurança).

### Adicionado
- Motor temporal puro (`engine/time/*`, `engine/scheduler/*`): minuto inteiro do mundo, calendário
  gregoriano proléptico (anos 1–9999), idade, estações, períodos do dia, calendário escolar.
- Comandos temporais validados e idempotentes (`executeTimeCommand`), com lista restrita para a IA
  (consultar, criar compromisso, agendar acontecimento).
- Agenda: compromissos (criar, editar futuros, confirmar, adiar, cancelar), lembretes, conflitos,
  multitarefa, prioridades, alvo "próximo compromisso".
- Rotinas permanentes com recorrência diária, dias da semana, semanal, mensal, anual, a cada N dias,
  **ciclo de N dias** e tempo livre; modelos prontos; adaptação por fadiga.
- Métodos de treino editáveis (`define-method`) e **sequências de fases** (`create-method-sequence`):
  uma rotina por fase, em dias consecutivos de um ciclo; eficiência pelas etapas, nunca pelo nome.
- Projetos com etapas e gráfico de esforço.
- Necessidades: sono por idade, dívida de sono, refeições, subnutrição; efeitos na aprendizagem.
- Acontecimentos com dependências, visibilidade e paradas por relevância; críticos ocultos
  interrompem com motivo genérico.
- Avanços por duração ou destino, prévia (planejamento × estimativa), confirmação acima de 30 dias,
  processamento agrupado (tolerância 1 %), Worker, progresso com datas, cancelamento e recuperação
  após recarga; relatórios do avanço e por período; histórico agregado.
- Páginas Tempo, Calendário (ano, mês, semana, dia, compromissos, lembretes, calendário escolar),
  Rotinas (atuais, modelos, métodos de treino) e Projetos; relógio na barra superior.
- `npm run bench:time`, `npm run typecheck`; 230 testes novos do tempo; auditoria de contraste
  ampliada às novas telas e diálogos.
- `docs/TIME_SYSTEM.md`, `docs/ETAPA_04.md`.

### Corrigido
- Navegar para depois de dezembro de 9999 ou antes de janeiro do ano 1 gerava erro; a navegação
  agora para nos limites.

## [0.3.1] — 2026-12-03 — Manutenção visual: contraste e legibilidade

Correção transversal de interface (não é uma nova etapa). Nenhuma mecânica, fórmula, rank,
campanha, salvamento ou estrutura narrativa foi alterada; `RULES_VERSION` continua 0.3.0.

### Adicionado
- Papéis semânticos de cor em `tokens.css` e utilidades correspondentes: `text-ink-secondary`,
  `text-ink-disabled`, `text-heading`, `text-success`, `text-warning`, `text-info`,
  `text-placeholder`, `border-line-control` e `opacity-disabled`.
- `src/tests/contrast.test.ts`: 50 verificações de contraste WCAG 2.2 AA calculadas dos tokens
  (todos os papéis de texto × todos os fundos × 5 temas × alto contraste; botão preenchido;
  bordas de controle; foco; desabilitado; hierarquia).
- `scripts/contrast-audit.cjs` (`npm run audit:contrast`): auditoria da interface renderizada em
  Chromium (4 larguras × 5 temas; rotas, abas, diálogos, gaveta, notificações, hover e foco).

### Alterado
- Tons de estado (perigo, sucesso, informação, arcano) clareados mantendo o matiz, para servirem
  também como texto (≥ 4,5:1 sobre qualquer superfície); novo tom de aviso (`--ww-warning`)
  separado do dourado de destaque.
- Texto auxiliar `#a6a7b5` → `#a6adba` e novo texto secundário `#b8bec9`.
- Corvinal: bronze de destaque clareado (`#b4875a` → `#c4986c`) para ≥ 4,5:1 sobre superfícies
  elevadas.
- Bordas de campos, seletores, caixas de seleção e interruptores usam `--ww-border-control`
  (≥ 3:1 com o fundo); antes a borda tinha 1,2–1,6:1 e o campo quase sumia.
- Desabilitados padronizados com `--ww-disabled-opacity` (0,75; 0,85 no alto contraste) em vez de
  0,40–0,50 — continuam identificáveis e legíveis.
- Removidas opacidades aplicadas a texto (`text-ink-muted/70`, `text-accent/80`, `/90`,
  `placeholder:…/70`, `opacity-80` no rodapé do menu).
- Regras base globais: placeholder com cor própria e opacidade 1 (o Firefox aplicava 0,54),
  autopreenchimento do navegador sem fundo claro/texto preto, `<a>`, `mark`, `hr`, `option`
  desabilitada e controles desabilitados herdam cores do tema.
- Gráfico de linha: rótulos dos eixos em HTML com tamanho fixo legível (antes eram texto SVG que
  encolhia para ~6 px em celulares).
- Notificações, selos e avisos da criação usam os papéis `success`/`warning`/`info`/`danger`.

## [0.3.0] — 2026-12-03 — Etapa 03/20: Motor de atributos, ranks e progressão gradual

### Adicionado
- Motor de regras local e puro (`src/engine/mechanics/`), sem IA, com autoridade sobre todos os
  valores: 12 atributos em ponto fixo (1 ponto = 10 000 unidades), valor inicial/base/fração/
  modificadores/efetivo/limite, curva D(A) = 1 + (A/100)^1,35 com integral exata, zona de limite
  e potencial ilimitado como `null`.
- Ranks E–EX calculados (patamar numérico × rank consolidado), requisitos qualitativos para B+
  com caminhos alternativos e versionados; nenhuma conquista é inventada.
- Treinamento: 15 atividades estruturadas, grupos de fatores limitados, distribuição de esforço,
  adequação de dificuldade, falha, repetição × prática deliberada, métodos personalizados como
  dados, consolidação de progresso pendente, fundamentos, excesso de treino.
- Conhecimento (teoria × prática) e experiência contextual separados dos atributos; talentos
  com efeitos estruturados e limitados (latentes sem efeito, personalizados pendentes); afinidades.
- Energia (reserva × 1), eficiência por controle, ações mágicas genéricas de teste, efeitos
  sustentados; saúde sublinear; fadiga física/mental/mágica; recuperação apenas por duração
  autorizada; modificadores com ordem determinística, acumulação e anti-duplicação.
- Avaliações especializadas (combate intrínseco × prontidão, acadêmica, pesquisa, alquimia,
  social, física, mental, canalização, magia geral) e comparação por nível de informação.
- Contrato de comandos (Zod) com transação, idempotência por `operationId`, eventos sumarizados,
  instantâneos reduzidos e RNG determinístico por fluxo; a IA só pode pedir ações.
- Simulador de longo prazo (individual e agrupado adaptativo), 9 perfis de atividade, níveis de
  resolução para NPCs, manutenção e perda controlada de condicionamento.
- Ficha funcional em abas: Atributos (lista + detalhe), Rank, Condições, Progresso,
  Avaliações, Histórico (gráfico SVG leve) e Identidade; módulo "Atributos" disponível.
- Barra superior da campanha com rank, saúde, energia mágica e fadiga reais.
- Laboratório isolado `/laboratorio` (link em Configurações): prévia detalhada de treino,
  ações, simulação longa em Web Worker (com contingência) e comparação de personagens fictícios.
- `docs/BALANCING.md` com fórmulas, parâmetros, resultados reais e desvios.

### Alterado
- Texto branco em todos os elementos com fundo de destaque preenchido (botões principais,
  escolhas selecionadas, caixas marcadas); o fundo foi escurecido por tema (token
  `--ww-accent-fill`) para manter contraste ≥ 4,5:1. Listas nativas de `<select>` com fundo e
  texto do tema.
- Tabelas (Avaliações, Histórico, Laboratório, tabelas genéricas) passam a herdar a cor e a
  fonte do tema explicitamente (`text-ink` e regra base para `table/th/td`); antes, alguns
  navegadores exibiam os rótulos das linhas em preto. Verificado nos 5 temas, em todas as abas
  da ficha e do laboratório.
- Campanha `schemaVersion` 2 com `state.mechanics`; migração automática v1 → v2 na leitura,
  com cópia de segurança do salvamento original (`wwrpg:campaign-backup:v1:<id>`).
- Status de efeitos dos talentos: `structured` / `future-stage` / `pending-validation`.
- Despacho de comandos no store carrega o motor de comandos sob demanda.

## [0.2.0] — 2026-12-03 — Etapa 02/20: Criação de personagem e personalização da campanha

### Adicionado
- Assistente de criação em 10 seções (`/nova-campanha/:etapa`), carregadas sob demanda, com
  prévia, progresso, avançar/voltar, edição de qualquer seção, gerar aleatório, reiniciar e
  "salvar e sair"; layout de três colunas no desktop e uma seção por vez no celular.
- Tela inicial da criação: configuração recomendada, 7 predefinições (incl. "Do zero ao
  ilimitado"), geração aleatória, recuperação/descarte de rascunho com confirmação.
- Modos canônico, história alternativa, sandbox, hardcore e personalizado como predefinições
  editáveis de um único conjunto de regras; 12 épocas com certeza de datas (canônica/estimada/campanha).
- Identidade, aparência (características fantásticas condicionadas às regras, retrato importado
  ≤512 px no IndexedDB), origem e família (gerada/parcial/personalizada), condição
  socioeconômica em nuques, personalidade (16 traços, arquétipos), valores, medos, motivações.
- Catálogo de 14 talentos classificados (cânone/original), talentos personalizados, latentes e
  ocultos, afinidades por área, 6 níveis de potencial, 12 atributos (5 métodos), conhecimento inicial.
- Contexto inicial (datas, idade derivada, situação escolar, instituição, preferência de casa,
  cenário, varinha/patrono/animagia/companheiro como preferências), regras avançadas e preferências narrativas.
- Gerador local reproduzível por semente com bloqueios por seção.
- Revisão com ficha completa e classificação erro/aviso/incomum/futuro com links às seções.
- Criação real da campanha (schema Zod v1), persistida em `localStorage`, aberta no painel com
  prólogo baseado nos dados; "Continuar campanha" após recarregar; "Abrir" em Carregar campanha.
- Módulo "Ficha de personagem" disponível (`/campanha/ficha`).
- Modo econômico nas configurações (remove cenário, desfoques, texturas e animações).

### Alterado
- Preferências passam para a versão 2 (migração automática v1→v2).
- `CampaignRepository` ganha leitura, gravação, exclusão e última campanha.

## [0.1.0] — 2026-12-03 — Etapa 01/20: Arquitetura, interface e identidade visual

### Adicionado
- Projeto React 19 + TypeScript estrito + Vite 7 + Tailwind CSS 4 + Zustand + React Router + Zod.
- Tokens de design centralizados (paleta arcana) e temas visuais das quatro casas.
- Fontes locais (Cinzel, Cormorant Garamond, Lora, Inter) com fallbacks.
- Menu principal imersivo com cenário original em SVG, versão e etapa.
- Telas: Nova campanha (aviso da etapa 2), Carregar campanha (estado vazio real), Importar
  salvamento (modal de indisponibilidade até a etapa 5), Enciclopédia (estrutura inicial),
  Configurações, Créditos, 404.
- Painel de jogo em quatro regiões (barra superior, navegação, narrativa, contexto) com
  painéis recolhíveis e drawers em telas pequenas.
- Modo demonstração `/demo` com capítulo original e personagem fictício, claramente identificado.
- Componentes narrativos (capítulo, parágrafo, diálogo, evento, resultado, mudança de
  atributo, descoberta, conquista, relatório de período), escolhas e ação personalizada.
- Biblioteca de componentes reutilizáveis (29 componentes base + feedback).
- Configurações persistentes e versionadas: tema, texto narrativo, escala, animações,
  movimento reduzido, contraste, densidade, painéis, idioma.
- Contratos de domínio iniciais (Campaign, Character, WorldState, Chapter, PlayerAction,
  NarrativeChoice, GameEvent, GameDate, GameSettings, GameNotification).
- 69 testes automatizados; documentação permanente (CLAUDE.md, PROJECT_STATUS.md, docs/).
