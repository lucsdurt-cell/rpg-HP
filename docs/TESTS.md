# Testes

## Etapa 10 — execução de 04/12/2026 (v0.10.0)

- `npm run lint`: sem erros nem avisos.
- `npx tsc -p tsconfig.app.json --noEmit`: sem erros (antes, corrigidos: import duplicado, status de
  acontecimento inexistente, unidade atual devolvendo objeto em vez de id, tipos literais, índice
  possivelmente indefinido, exportação da página para o `lazy`, um `null` possível no teste novo).
- `npm run test`: 65 arquivos, 808 testes, todos passando (60 s nesta máquina).
- `npm run build`: concluído; a página Hogwarts fica num pedaço próprio (41,3 kB; 12,0 kB gzip) e o motor
  escolar entra sob demanda. O aviso de pedaço grande é o do WebLLM, já existente.
- `npm run audit:contrast`: 5586 telas (280 a mais que na etapa 9: as 12 abas de Hogwarts, unidades abertas
  com plano de estudo e pesquisa na biblioteca, em todos os temas e larguras), 442 407 elementos medidos,
  0 problemas (4 isentos em componentes desabilitados, já existentes).
- Problemas encontrados e corrigidos durante a etapa (pelos testes):
  - falta não contada quando a rotina estava pausada → frequência passou a contar as aulas realizadas;
  - cena de espera mostrava o protagonista "ocupado: Deslocamento" → só esperas que cobrem uma aula
    passam pelas rotinas;
  - save de sete anos com 349 KB → livro de pontos limitado a 400 lançamentos (185 KB);
  - notas dos colegas desiguais (Transfiguração e Astronomia sempre T) → assuntos antigos dos NPCs
    ligados às disciplinas, aulas da grade real nos avanços longos e exigência desde o início da escola.
- Novos testes:
  - `schoolAcceptance` (31): cenários §209–243 — Nico na data atual sem passado inventado, saves
    antigos, carta e matrícula, Seleção sem linhagem, grade sem choques e com Astronomia à noite,
    professores pela linha temporal (morte → substituto; Dumbledore vivo continua diretor), aula como
    rotina, falta não ensina, distribuição exata do ganho, teoria ≠ prática, estudo antecipado com
    pré-requisitos, deveres, provas explicáveis, atributo não aprova sozinho, N.O.M./N.I.E.M., pontos e
    Taça, disciplina com descoberta, Seção Reservada, clubes secretos, Vira-Tempo, ações escritas,
    cena de aula com professor real, outra escola, IA só consulta, idempotência, determinismo, notas dos
    colegas calculadas e escondidas.
  - `schoolInterface` (6): menu → aba Visão geral, cada aba por `?aba=`, grade com professores, plano de
    estudo pelo comando escolar virando rotina, biblioteca sem Seção Reservada, demonstração sem dados.
  - `schoolCalibration` (1): esforço de referência medido no motor da etapa 3.
  - `schoolPerformance` (2), medições SINTÉTICAS em Node 22/Vitest, 4 núcleos (não navegador):

    | Medição | Resultado |
    |---|---|
    | Grade horária (1ª vez / em cache) | 6–10 ms / ~0 ms |
    | Criar a escola na campanha | 53–57 ms |
    | Uma semana de aulas | 43–51 ms |
    | View model das abas | 2,6–3,2 ms |
    | Sete anos até a formatura (sem vida social) | 1,45–1,62 s; estado escolar 181–185 KB |
    | Um mês com vida social (39 NPCs) | 135–205 ms |
    | Um ano letivo com vida social | 0,9–1,1 s |

## Etapa 9 — execução de 04/12/2026 (v0.9.0)

- `npm run lint`: sem erros nem avisos.
- `npx tsc -p tsconfig.app.json --noEmit`: sem erros (2 corrigidos antes: índice de atributo sem tipo
  e `node:fs` no teste de desempenho).
- `npm run test`: 61 arquivos, 768 testes, todos passando. Depois da subida de versão, o teste do menu
  esperava "0.8.0"/"Etapa 08"; corrigido e re-executado só esse arquivo (9 passando).
- `npm run build`: concluído; a página Relacionamentos fica num pedaço próprio (19,8 kB) e o motor
  social em pedaços carregados sob demanda (fora do pacote inicial). O aviso de pedaço grande é o do
  WebLLM, já existente.
- `npm run audit:contrast`: 5306 telas (140 a mais que na etapa 8, das abas de Relacionamentos, da ficha com uma ação real e da
  configuração com números ligados), 410 722 elementos medidos, 0 problemas (4 isentos em componentes
  desabilitados, já existentes).
- Novos testes:
  - `socialAcceptance` (32): cenário de Nico (camada criada na data atual, sem passado inventado),
    salvamentos antigos, determinismo, autonomia de uma semana e de um mês sem o protagonista,
    explicação das decisões, Hermione estuda sozinha e só sabe o que praticou, ganhos diferentes,
    Fred e Jorge sem resultado de invenção inventado, anti-"farm", amizade gradual com memórias,
    assimetria, rivalidade sem inimizade, promessa quebrada e reparação parcial, vínculo que sobrevive
    a dois anos sem contato, bloqueios de romance e consentimento, conhecimento individual, rumor falso
    pelas relações reais, efeito borboleta (Hermione conta à professora e a linha temporal registra),
    0 divergências só com o cânone, disponibilidade, IA só consulta, idempotência, isolamento entre
    campanhas, troca de resolução, um ano letivo válido no esquema, recuperação, variedade das falas,
    cena social sem duração e sem rótulo, narrador e ficha sem números nem conhecimento privado.
  - `socialInterface` (5): menu lateral → aba Pessoas, cada aba por `?aba=`, conversar pela ficha muda
    a relação pela loja (sem números ocultos), configuração gravada, demonstração sem dados.
  - `socialPerformance` (6), medições SINTÉTICAS em Node/Vitest (não navegador), nesta máquina, em
    duas execuções (isolada e na suíte completa):

    | Medição | Resultado |
    |---|---|
    | 1000 decisões de Hermione | 16,6–25,6 ms |
    | 100 NPCs sintéticos, 7 dias / +28 dias | 316–505 ms / 206–315 ms; 353 KB |
    | 1 000 NPCs sintéticos, 7 dias / +28 dias | 263–481 ms / 215–287 ms; 1,7 MB |
    | 10 000 NPCs sintéticos, 7 dias | 371–435 ms; 12,2 MB (8 detalhados, 400 intermediários, 9 628 agregados) |
    | Campanha de Nico, 1 ano | 697–867 ms; estado social 241 KB |
    | Campanha de Nico, 10 anos | 4,1–5,6 s; tamanho por ano 235 → 758 KB, estável a partir do 7º ano |

- Não executado: desempenho em navegador real e em aparelho modesto, consumo de memória do processo,
  Firefox, Safari e leitores de tela reais; narrador com modelo real (só o local e respostas simuladas).

## Etapa 8 — execução de 04/12/2026 (v0.8.0)

- `npm run lint`: sem erros nem avisos.
- `npm run test`: 58 arquivos, 725 testes, todos passando.
- `npm run build`: concluído; o motor e a biblioteca da história ficam num pedaço carregado sob
  demanda (fora do pacote inicial).
- `npm run audit:contrast`: 5166 telas (140 a mais que na etapa 7, das abas da Linha do tempo e da comparação ligada), 395 675 elementos medidos, 0 problemas (4 isentos em componentes desabilitados, já existentes).
- Novos testes:
  - `historyTimeline` (29): biblioteca válida e imutável, dependências inválidas detectadas, cânone
    preservado sem intervenção (0 divergências até 2020), variação natural determinística, pequena
    mudança, Sirius inocentado e a cascata, fuga do rato, diário destruído, Cedrico sobrevive, morte
    alternativa de Dumbledore, protagonista ausente, conhecimento e spoilers, conhecimento prévio,
    contar a alguém, isolamento e ramificação, determinismo e sincronização incremental,
    idempotência, limites da IA, correção, modos e alterações iniciais.
  - `historyPerformance` (1): um ano 0,9 ms; um século 3,8 ms (100 passos anuais: 30,6 ms); estado
    de um século 85,1 KiB (medido nesta máquina).
  - `historyNarrative` (5): história criada na primeira continuação, Seleção antes, oportunidade
    histórica como decisão neutra, agir × deixar passar, notícias como cena e memória.
  - `historyInterface` (3): menu lateral → aba Acontecimentos sem segredos, comparação desligada
    até ser ligada (com aviso), demonstração sem dados inventados.

## Etapa 7 (lore) — execução de 04/12/2026 (v0.7.3-alpha.1)

- `npm run lint`: 0 erros, 0 avisos (3 erros corrigidos antes: import de tipo e variáveis não usadas).
- `npm run test`: **687 testes em 54 arquivos**. A execução completa teve 1 falha: o teste do menu
  esperava a versão antiga depois da subida para 0.7.3-alpha.1; corrigido e re-executado só esse
  arquivo (9 passando). Antes disso, o teste da História jogável falhava porque digitava a fala
  enquanto a escolha anterior ainda gravava ("Processando…"); agora espera a gravação terminar
  (3 execuções seguidas passando). Novos: `loreLibrary` (7), `loreCanon` (6), `encyclopediaLore` (2),
  `referenceBooks` (8, só textos sintéticos), `referenceBooksUi` (1).
- Importação conferida fora dos testes com os 7 arquivos `.txt` reais do usuário: os 7 livros
  detectados e trechos ranqueados pela cena (o texto não foi gravado no repositório).
- `npm run build`: concluído (aviso de chunk grande é o do WebLLM, já existente).
- `npm run audit:contrast` (build servido em `vite preview --port 4173`): **5026 telas, 0 problemas**
  (4 isentos em botões desabilitados, já conhecidos); agora cobre as abas da Enciclopédia e o
  verbete aberto. A seção de livros de referência entra pela tela de Configurações.
- Não executado: trechos enviados a um modelo WebLLM real (só respostas simuladas), Firefox,
  Safari e leitores de tela reais.

## Etapa 7.2 — execução de 04/12/2026 (v0.7.2-alpha.1)

- `npm run lint`: 0 erros, 0 avisos.
- `npm run test`: **663 testes em 49 arquivos**. A primeira execução completa teve 1 falha: o teste do
  menu esperava a versão antiga depois da subida para 0.7.2-alpha.1; corrigido e re-executado só
  esse arquivo (9 passando). Novos: `narrativePassage72` (16, cenário "Nico Fieldcamp": chegada →
  Seleção, idempotência, pesos da Seleção, banquete e primeira semana, semana escolar, vida em casa,
  comandos de tempo, continuidade, liberdade, limites de um mês), `passageText72` (5: limpeza de
  `<think>`, validação, troca da leitura da cena), `storyReading72` (1: livro, "Continuar a história",
  modo leitura).
- Medido no teste de limites (Vitest, contêiner): um mês de jogo, da chegada até 1º/10, em
  **38 passagens, 399 ms**, estado narrativo final com **44 412 caracteres**.
- `npm run build`: concluído (aviso de chunk grande é o do WebLLM, já existente).
- `npm run audit:contrast` (build servido em `vite preview --port 4173`): **4946 telas, 0 problemas**
  (4 isentos em botões desabilitados, já conhecidos). Cobre a História com "Continuar a história" e o
  modo leitura em todos os temas.
- Não executado: passagens reescritas por um modelo WebLLM real (só respostas simuladas), Firefox,
  Safari e leitores de tela reais.

## Etapa 7.1 (versão independente) — execução de 03/12/2026 (v0.7.1-alpha.4)

- `npm run lint`: 0 erros, 0 avisos. `npm run test`: **634 testes passando em 44 arquivos**. Novo:
  `standalone` (4: caminho-base das rotas, detecção da visualização do Claude, ausência de falso
  alarme, entrega de arquivo pela capacidade `downloads`). Corrigido o teste do menu, que falhava
  desde a subida para 0.7.1-alpha.3 (o registro da alpha.3 abaixo foi feito antes dessa subida).
- `npm run build`, `npm run build:pages` e `npm run build:artifact`: concluídos.
- Build do Pages servido em `/rpg-HP/` (Chromium): menu, navegação para Configurações, endereço
  direto `/rpg-HP/laboratorio/webllm`, nenhuma resposta ≥ 400, nenhum erro no console, worker em
  `/rpg-HP/assets/webllm.worker-*.js`; o WebLLM pediu a biblioteca `.wasm` oficial (respostas
  simuladas). Aviso de ambiente restrito ausente fora do Claude.
- Build do artifact no visualizador do Claude: o aviso "Download de modelos só na versão
  independente" aparece no gerenciador de modelos.
- Contraste: o aviso novo usa só tokens (`text-warning`, `text-ink-secondary`, `border-line-control`);
  a auditoria automática roda em localhost, onde o aviso não aparece, então não o mediu.
- Não executado: download real, inferência, salvar arquivo pela capacidade `downloads` no Claude
  real e publicação no Pages (depende de ativar o Pages no repositório).

## Etapa 7.1 (correção do download) — execução de 03/12/2026 (v0.7.1-alpha.3)

- `npm run lint`: 0 erros, 0 avisos. `npm run build`: concluído.
- `npm run test`: **630 testes passando em 43 arquivos**. Novo: `webllmDownload` (9: URLs
  oficiais, alternativas q4f32_1, sondagem ok/CSP/rede/403/404/503, tradução de erros incluindo
  falha do Cache no meio do download, fallback do worker para a thread principal, nova tentativa).
- Navegador (Chromium + SwiftShader, `vite preview`, respostas simuladas por rota): CSP do
  artifact, 403, sem rede e `.wasm` 404 durante o download real mostram a causa precisa e
  "Tentar novamente". Detalhes em `AI_TESTING.md`.
- `npm run audit:contrast`: 4901 telas, **0 problemas** (4 isentos em botões desabilitados, já
  conhecidos). Agora cobre o diálogo de download e a mensagem de erro de acesso.
- Não executado: download real dos pesos, carga em GPU e geração (sem GPU; Hugging Face
  bloqueado no contêiner). Roteiro em `ETAPA_07_1.md`.

## Etapa 7.1 (parte 2) — execução de 03/12/2026 (v0.7.1-alpha.2)

- `tsc -b`: sem erros. `npm run lint`: 0 erros, 0 avisos.
- `npm run test`: **617 testes passando em 42 arquivos**, duas execuções completas seguidas.
  Novo: `webllmStore` (+1: memória ativa entra no contexto com a opção ligada e não entra
  desligada). `webllmStore` passou a espionar o cliente real em vez de simular o módulo.
- Instabilidade corrigida: o teste de interface da História falhava na suíte completa porque a
  loja importava o cliente WebLLM dinamicamente a cada turno. Agora consulta um registro mínimo
  (`engineRegistry.ts`), sem importação dinâmica quando não há modelo.
- `npm run build`: concluído; chunk principal 347 kB (114 kB gzip), sem referência ao chunk do
  WebLLM.
- Sem mudança visual além de um texto de ajuda nas Configurações; auditoria de contraste não
  repetida (a última, da parte 1, teve 0 problemas).

## Etapa 7.1 (parte 1) — execução de 03/12/2026 (v0.7.1-alpha.1)

Resultados reais sobre o código desta entrega:

- `tsc -b`: sem erros. `npm run lint`: 0 erros, 0 avisos.
- `npm run test`: **616 testes passando em 42 arquivos**. Novos: `webllm` (30), `webllmProvider` (8),
  `webllmStore` (2), `narrativeAi` (+3 de migração/configuração). Alterados de propósito: padrão do
  provedor agora é WebLLM sem modelo; versão do menu (0.7.1-alpha.1); a interface confere que nenhuma
  das duas chaves de configuração é gravada com endereço inseguro.
- Instabilidade observada: rodando junto com a auditoria de contraste (máquina sobrecarregada), um
  teste de `/demo/tempo` e um de `narrativeInterface` falharam por tempo uma vez cada; passam isolados
  e na execução completa final acima.
- `npm run build`: concluído; chunk principal 346 kB (114 kB gzip). O WebLLM fica em chunk próprio
  (`lib-*`, 6,2 MB) e no worker, carregados só sob demanda.
- Navegador real (Chromium sem GPU, adaptador de software SwiftShader): `/laboratorio/webllm` abre,
  mostra veredito "Incerto" com motivos, nenhum pedido externo ao abrir, sem erros no console; o menu
  principal não carrega o chunk do WebLLM.
- `npm run audit:contrast` (build servido em `vite preview --port 4173`): 4851 telas, 344188 elementos,
  **0 problemas** (4 avisos em botões desabilitados já existentes, isentos).
- **Não executado:** nenhum modelo foi baixado nem rodado (sem GPU e sem acesso ao Hugging Face no
  contêiner). Desempenho e qualidade dos modelos dependem dos relatórios do protótipo no navegador do
  usuário.

## Etapa 6 — execução de 03/12/2026 (v0.6.0)

Resultados reais sobre o código final:

- `tsc -b`: sem erros.
- `npm run lint`: 0 erros, 0 avisos.
- `npm run test`: **573 testes passando em 39 arquivos** (521 da etapa 5 + 52 novos). Testes
  anteriores alterados de propósito: versão/etapa do menu principal (0.6.0, 06/20); "Inteligência
  artificial" saiu da lista "Em breve" das Configurações; o fluxo de criação procura o link "Ver
  ficha de personagem" na nova tela inicial da História.

| Arquivo | Testes | Cobre |
|---|---:|---|
| narrativeEngine | 16 | primeira cena válida e determinística, saves antigos sem narrativa, falas literais, compostas, resultado declarado, pedido ao mestre, escolha com tempo pelo motor, reenvio recusado, determinismo, impossível, feitiço como tentativa, avanço como pedido ao motor temporal, promessa na memória, próxima cena e capítulo com corpo |
| narrativeStore | 5 | IndexedDB: começar uma vez e recarregar mantendo a cena, promessa gravada junto com o estado sem duplicar no reenvio, avanço de tempo real + cena de transição, regenerar sem mudar resultado/relógio, capítulo com registro e corpo integral |
| narrativeInterface | 3 | História pela interface (começar, escolher, fala literal, regenerar, concluir capítulo), rascunho preservado ao recarregar, preferências na campanha e provedor recusando chave |
| narrativeAi | 8 | endereço com chave/credenciais/http externo recusado, configuração adulterada volta ao local, limites de JSON, pacote sem segredos e com dados não confiáveis separados, validador (fala inventada, NPC ausente, números, injeção), texto aceito muda só a narração, falha → `safe-local`, proxy (sucesso, HTTP, JSON inválido, tempo esgotado), loja com IA fora do ar |
| narrativeAcceptance | 19 | 12 cenários iniciais (6–12 escolhas, ≥ 5 abordagens, passiva, sem repetição), ações bobas/absurdas sem punição, condicional, ocupado, estudo de 2 h = 120 min, pausar rotina, revisão antiga, serialização, 200 turnos |
| savesInterface (+1) | 1 | promessa criada pelo formulário e cumprida só com decisão como evidência |

- Desempenho medido (Node, jsdom): 200 turnos seguidos dentro do limite de 20 s do teste, com
  janelas limitadas (≤ 40 interações na cena, ≤ 300 ids processados, ≤ 400 linhas de capítulo).
- `npm run build`: concluído; chunk principal 345 kB (113 kB gzip). O motor narrativo fica em chunk
  sob demanda (`turn` 92 kB / 31 kB gzip) e a página História em 31 kB / 10 kB.
- **Não testado:** chamada real a um modelo de IA (sem credenciais); o proxy `server/` só teve a
  sintaxe verificada (`node --check`). Navegadores além do Chromium.
- `npm run audit:contrast` (Chromium headless, build final servido por `vite preview`, 4 larguras ×
  5 temas, incluindo a tela inicial da História, a cena com escolha e fala reais, relatório mecânico
  aberto, diálogo "Concluir capítulo" e Configurações com a narrativa e o provedor em modo proxy):
  **4.600 telas, 342.768 elementos medidos, 0 problemas** (+4 ocorrências isentas já conhecidas da
  etapa 5 em componentes desabilitados). Código de saída 0.

## Etapa 5 — execução de 03/12/2026 (v0.5.0)

Resultados reais sobre o código final:

- `npm run typecheck` (`tsc -b`): sem erros.
- `npm run lint`: 0 erros, 0 avisos (`--max-warnings=0`).
- `npm run test`: **521 testes passando em 34 arquivos** (475 anteriores + 46 novos da etapa 5).
  Testes anteriores alterados de propósito: o menu principal agora abre a importação real (o teste
  do aviso "etapa 5" e o de foco no modal foram substituídos por um teste de navegação para
  `/importar`) e "Ficha de personagem" abre a aba Identidade (§109), então testes que esperavam a
  aba Atributos passaram a usar `/campanha/atributos` ou a clicar na aba.

| Arquivo | Testes | Cobre |
|---|---:|---|
| persistence | 20 | CRUD, revisões, conflitos, idempotência, estado inválido, renomear/arquivar/duplicar, exclusão isolada, restauração/backup, políticas restrita e permanente, ramificação, retenção com fixados, checkpoint adulterado, exportação/importação (cópia, substituir com backup, adulterado, versão futura, não JSON, estrutura profunda, credenciais, gzip), migração do localStorage, estado corrompido + diagnóstico + restauração técnica, conflito entre duas abas, checkpoint de período, tempo de jogo, operação interrompida |
| memory | 11 | permissões da IA, idempotência, notas do jogador invisíveis a personagens e histórico de edição, promessa 1991→2050 com 3 000 registros (contexto, sem prazo, sem evidência, evidência inexistente), prazo e promessa futura, segredo fora da pesquisa e do contexto, isolamento, paginação, linha do tempo por ano, hierarquia de resumos, avisos de orçamento |
| persistenceAcceptance | 3 | saves reais das etapas 2, 3 e 4 migrados para o IndexedDB com original guardado; envelope corrompido preservado; avanço de 2 meses pelo store com checkpoints antes/depois e operação confirmada no diário |
| centuryAcceptance | 2 | §140: 7 750 registros simulados em 100 anos (6 000 acontecimentos, 1 000 capítulos com texto separado, 300 pessoas, promessas, decisões), carregamento seletivo, pesquisa, capítulo sob demanda, linha do tempo por década, promessa do 1º ano no contexto 100 anos depois, resumo, checkpoint, integridade, isolamento, exportação gzip e importação em banco independente · §141: transferência com comparação de identidade, atributos, data, energia/fadiga, rotinas, projetos, histórico, memórias e semente; continuidade determinística após importar |
| savesInterface | 10 | navegação lateral (Ficha → Identidade, Atributos → Atributos, Diário, Memórias, Salvamentos), `?aba=`, criar salvamento manual, demonstração sem salvamentos, cartões em Carregar, importação com prévia, arquivo inválido recusado, anotação + pesquisa + detalhe, promessa e objetivo, estado vazio honesto |

- `npm run build`: concluído; chunk principal 327,22 kB (106,6 kB gzip -9; Vite informa 107,48 kB),
  +11,8 kB em relação à 0.4.0. Dexie e a persistência ficam em chunks sob demanda (`db` 101 kB /
  33 kB gzip; `actions` 47 kB / 16 kB; páginas Salvamentos, Diário, Memórias, Importar e
  Recuperação entre 5,6 e 14,6 kB cada).

- `npm run audit:contrast` (Chromium headless, build final, 4 larguras × 5 temas, incluindo as
  telas novas: Carregar com "Mais ações", Importar, Recuperação, todas as abas de Salvamentos,
  Diário e Memórias, detalhe de registro; com anotação, objetivo e salvamento manual criados pela
  própria interface; hover e foco por teclado também em Salvamentos, Diário, Memórias, Carregar e
  Importar): **4.470 telas, 336.921 elementos medidos, 0 problemas** (+4 ocorrências isentas em
  componentes desabilitados: "Excluir" de checkpoint fixado e "Abandonar definitivamente",
  3,88–4,04:1 — WCAG não exige contraste de componentes desabilitados). Código de saída 0.
- Verificação manual em Chromium (Playwright, 1280 e 360 px): criação de campanha → anotação →
  detalhe → salvamento manual → pontos (2) → Carregar → Importar → Recuperação → recarga da
  página com a campanha preservada; sem erros de console. Encontrado e corrigido: no cartão de
  Carregar, "Último salvamento" quebrava o valor letra a letra (rótulo sem encolher numa coluna
  estreita); trecho de registros sem texto exibia as etiquetas.

**Não verificado:** Firefox e Safari reais; leitores de tela reais; IndexedDB de navegadores
móveis físicos; desempenho em celular.

### Benchmarks (`npm run bench:memory`)

Ambiente: Node v22.23.5, Intel Xeon 2,30 GHz, 4 núcleos, **fake-indexeddb (IndexedDB em memória
no Node)**. Não equivale a um navegador nem a um celular; serve para comparar cenários e detectar
regressões. Dados simulados e marcados "[SIMULAÇÃO]". Uma execução por cenário (sem mediana).
"Guardado" = estado + checkpoints + registros/capítulos serializados (aproximação do que o
navegador grava). "Heap Δ" é a diferença do heap do V8 entre o início e a exportação do cenário;
valores negativos indicam coleta de lixo no meio — é só indicativo.

| Cenário | Registros | Gravar dados (ms) | Carregar (ms) | Salvar (ms) | Pesquisa (ms) | Contexto (ms) | Checkpoint (ms) | Exportar (ms) | Importar (ms) | Exportado (KB) | Guardado (KB) | Heap Δ (MB) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 registros | 100 | 63,7 | 3,8 | 3,4 | 1,4 | 3,9 | 22,2 | 8,1 | 20,2 | 9 | 135 | 5 |
| 1.000 registros | 1.000 | 100,7 | 2 | 3,9 | 2,6 | 2,9 | 26,8 | 25,3 | 66,4 | 27 | 1.036 | 16 |
| 10.000 registros | 10.000 | 1.126,6 | 3,2 | 2,9 | 36,4 | 9,1 | 260,6 | 245,9 | 828,9 | 194 | 10.231 | 122,1 |
| 1.000 capítulos (3.000 caracteres cada) | 1.600 | 95,2 | 3,4 | 2 | 1,3 | 2,3 | 85 | 92,4 | 163 | 56 | 4.778 | 47,9 |
| 5.000 capítulos demonstrativos | 5.600 | 430,6 | 1,6 | 1,9 | 1,4 | 2,3 | 302,6 | 253,5 | 621,3 | 190 | 21.392 | -15 |
| 5 campanhas × 2.000 registros (mede a 1ª) | 2.000 | 641,6 | 1,7 | 2,3 | 5,3 | 9,8 | 38,8 | 44,4 | 120,3 | 47 | 2.058 | 90,4 |
| Cem anos (8.000 acont., 1.000 cap., 300 pessoas) | 9.850 | 941,5 | 2 | 2,3 | 40,4 | 20,2 | 376,6 | 370,9 | 726,4 | 211 | 14.115 | -174,1 |

Pico de memória residente do processo nessa execução: 579 MB (inclui o Node e todos os bancos em memória).

**Cenário de 100 000 registros: não concluído.** Executado à parte (`npm run bench:memory -- 100k`)
com limite de 40 minutos; foi interrompido pelo limite (`timeout`, código 124) antes de imprimir sua
linha (a linha só sai no fim do cenário; não se sabe em qual fase parou) — nenhuma medição foi obtida, portanto nenhum número é declarado. Memória
residente observada durante a execução: ~1,2 GB. A causa provável é o fake-indexeddb (estrutura em
memória com custo alto por registro em índices multiEntry), não necessariamente o navegador; o
comportamento com 100 000 registros em IndexedDB real **não foi medido**. Fica como pendência
(§142 "quando viável").

Leitura dos números:
- **Carregar e salvar não dependem do tamanho do histórico** (1,6–3,8 ms de 100 a 10 000
  registros): o estado não carrega registros nem capítulos.
- **Pesquisa** antes da correção desta etapa: 680 ms em 10 000 registros (`distinct()` em índice
  multiEntry); depois: 36 ms. Contexto narrativo: ≤ 20 ms em todos os cenários.
- Checkpoint, exportação e importação crescem com o tamanho (instantâneo completo): ~0,3 s,
  ~0,25 s e ~0,8 s em 10 000 registros.
- Metas adotadas a partir das medições (não garantias): carregar < 50 ms e salvar < 50 ms em
  qualquer tamanho; pesquisa e contexto < 100 ms até 10 000 registros; checkpoint/exportação < 1 s
  até 10 000 registros. Aparelhos reais podem ser várias vezes mais lentos.

## Etapa 4 — execução de 03/12/2026 (v0.4.0)

Resultados reais sobre o código final:

- `npm run typecheck` (`tsc -b`): sem erros.
- `npm run lint`: 0 erros, 0 avisos (`--max-warnings=0`).
- `npm run test`: **476 testes passando em 29 arquivos** (246 anteriores + 230 novos do tempo).

| Arquivo | Testes | Cobre |
|---|---:|---|
| timeCalendar | 20 | minuto do mundo, datas, bissextos, limites 1–9999, idade, estações |
| timeRoutines | 35 | recorrências, prioridades, conflitos, multitarefa, sono/refeições, adaptação |
| timeAdvance | 26 | avanços por duração/destino, agrupamento, equivalência, cancelamento, pedaços |
| timeEvents | 22 | fila, dependências, visibilidade, paradas, críticos ocultos |
| timeAutomation | 16 | automações ligadas ao motor (revisão, descanso, adaptação) |
| timeRecovery | 9 | recarga durante avanço, retomada, idempotência |
| timePeriodReport | 10 | relatórios por período e granularidade |
| timePresentation | 27 | view models (relógio, agenda, prévia, formulários) |
| timeCalendarViews | 17 | visões de mês e semana, limites de navegação |
| timeYearView | 4 | visão anual (fases, marcações, hoje, limites) |
| timeMethodSequence | 7 | `define-method`, nome sem efeito, layout de fases, execução em 13 dias, rejeições, ciclo |
| timeAcceptance | 6 | cenários completos de campanha |
| timeInterface | 21 | páginas Tempo/Calendário/Rotinas/Projetos (RTL) |
| timeViewsInterface | 8 | abas Ano/Mês/Semana, editar compromisso, métodos e sequências (RTL) |
| timeReportsInterface | 2 | relatórios na interface (RTL) |

- `npm run build`: concluído; chunk principal 315,46 kB (103,47 kB gzip); páginas e motor
  pesado do tempo carregados sob demanda.
- `npm run bench:time`: ver `docs/BALANCING.md` §11 (Node v22.23.5, Xeon 2,1 GHz, 4 núcleos;
  medido antes de §32, que não muda o laço de avanço).
- `npm run audit:contrast` (Chromium headless, build final, 4 larguras × 5 temas, incluindo as
  novas telas: abas do Calendário com Ano, edição de compromisso, novo método, sequência de
  fases): **3.360 telas, 287.112 elementos medidos, 0 problemas** (+2 ocorrências isentas: o botão
  desabilitado "Abandonar definitivamente" da rotina de necessidades básicas, 3,88–4,04:1 — WCAG não exige
  contraste de componentes desabilitados). Duração: 26 min 23 s, código de saída 0.

**Não verificado:** Firefox e Safari reais; leitores de tela reais; aparelhos fracos físicos
(nenhuma afirmação de desempenho em celular).

## Manutenção visual — execução de 03/12/2026 (v0.3.1)

Correção transversal de contraste (não é etapa). Resultados reais:

- `npm run lint`: 0 erros, 0 avisos.
- `npm run test`: **246 testes passando** em 14 arquivos (196 anteriores + 50 novos em
  `src/tests/contrast.test.ts`: contraste dos tokens em 5 temas × normal/alto contraste).
- `npm run build`: concluído; CSS e JS principais praticamente inalterados (nenhuma
  biblioteca nova).
- `npm run audit:contrast` (Chromium headless, build de produção servido por `vite preview`):
  - larguras 360, 768, 1024 e 1440 px × temas Arcano, Grifinória, Sonserina, Corvinal e Lufa-Lufa;
  - todas as rotas (menu, nova campanha, 10 seções da criação com erros visíveis, carregar,
    enciclopédia, configurações, créditos, 404, demonstração, campanha e todas as páginas de
    módulo do menu lateral), 7 abas da ficha, 3 abas do laboratório com resultados gerados,
    gaveta do menu (< 1024 px), diálogo de exclusão, notificação de salvamento;
  - em 1440 px: hover de até 40 elementos interativos e 25 passos de foco por teclado em 6 páginas
    por tema; tooltips quando visíveis;
  - **resultado final: 1.915 telas, 110.015 medições, 0 problemas** (texto 4,5:1 / grande 3:1,
    placeholders, bordas de controles 3:1, foco visível). Duração: 11 min 43 s.
  - Antes das correções finais a auditoria apontou: descrição de cartão desabilitado (4,44:1),
    botão principal desabilitado (3,98–4,21:1) e motivo de escolha indisponível (4,35:1) — todos
    corrigidos.
- Inspeção visual por capturas de tela (menu com cenário, criação a 360 px, campanha, ficha com
  hover/foco, configurações): textos legíveis, bordas de campos visíveis, foco destacado.

**Não verificado:** Firefox e Safari reais (apenas Chromium disponível); leitores de tela;
calendário, agenda, rotinas e projetos completos ainda não existem (etapas futuras) — apenas
seus estados vazios no painel lateral foram verificados.

## Etapa 3 — execução de 03/12/2026 (v0.3.0)

| Verificação | Resultado |
|---|---|
| `npx tsc -b` | ✅ sem erros |
| `npm run lint` (0 avisos permitidos) | ✅ |
| `npm run test` | ✅ **196/196** em 13 arquivos (≈16 s); 115 das etapas 1–2 mantidos, 3 ajustados (versão, ficha em abas, módulo Atributos disponível) |
| `npm run build` | ✅ chunk principal 460 kB (147 kB gzip; era 420/134); motor de comandos 32 kB, ficha 15 kB, laboratório 33 kB e Worker 156 kB carregados sob demanda |
| `npm audit` | ✅ 0 vulnerabilidades; nenhuma dependência nova |

Suítes novas (81 testes):
- `mechanicsAttributes.test.ts` (30) — §61: todos em 1 / soma 12, sem derivados armazenados,
  ponto fixo e fração preservada após JSON, modificador permanente/temporário/remoção/efetivo,
  limites e ilimitado (`null`), rejeição de NaN/Infinity/negativos/comando inexistente.
  §62: os 17 limites exatos (12 → E … 35 000 → EX), extremos, B+ sem evidência fica em C,
  requisitos cumpridos promovem, temporário não muda rank e permanente muda.
  §65: ordem determinística, acumulação limitada, não acumulável, renovação, substituição,
  "mais forte", limites de multiplicador, anti-duplicação, expiração só por tempo autorizado,
  persistência e recarga.
- `mechanicsProgression.test.ts` (20) — §63: D(A), integral e inversa, ganhos decrescentes
  com a magnitude, aditividade, ganho fracionário, fácil/adequado/difícil (com falha),
  distribuição, repetição × prática deliberada, orientação, afinidade, talento (latente sem
  efeito), bônus combinados ≤ 2,6, consolidação no sono, fadiga e recusa por exaustão,
  limites, ilimitado em nível 3 000. §64: energia máxima, consumo, consumo acima do
  disponível (nada gasto), reserva sustentada e liberação, esgotamento, recuperação até o
  máximo, alteração da capacidade, três fadigas e recuperação, sem negativos, nenhuma
  mudança pelo relógio real (Date.now adiantado 30 dias).
- `mechanicsSimulation.test.ts` (14) — §45 trajetória de referência; §66 comum, excepcional/
  ilimitado/multidisciplinar em 100 anos, especializados, limite baixo, insuficiente, excesso
  × sustentável, casual × dedicado; §42–43 individual × agrupado (≤ 1 %) e resoluções de NPC;
  §70 longevidade (continua evoluindo, sem exponencial, limites técnicos, reproduzível,
  histórico limitado) e 100 anos individual × agrupado; laboratório sem tocar no armazenamento.
- `mechanicsAcceptance.test.ts` (9) — §68 cenário principal (11 anos, 1991, nascida trouxa,
  ilimitado, todos 1, metamorfomagia + legilimência natural), evolução gradual e ganho menor em
  nível alto; §69 potência × eficiência, experiência no índice de combate, sem vencedor;
  contrato da IA, idempotência, transação sem efeito em falha, RNG determinístico por fluxo;
  migração v1 → v2 com backup.
- `mechanicsIntegration.test.tsx` (8) — §67 ficha com todas as abas, operação válida pelo
  store → interface → localStorage → nova leitura, dados da criação preservados, duplicata e IA
  recusadas, demonstração sem ficha, 360/768/1024/1440 px, laboratório isolado (prévia, treino,
  comparação e simulação) sem alterar a campanha.

### Tempos reais (Node/Vitest, 4 vCPUs Xeon 2,1 GHz; `BENCH=1 npx vitest run src/tests/mechanicsSimulation.test.ts --silent=false`)

| Simulação | Tempo | Resultado |
|---|---|---|
| Excepcional 10 anos — individual / agrupado | 625 ms / 237 ms | 4 248 / 4 252 (0,249 %) |
| Comum 10 anos — individual / agrupado | 281 ms / 171 ms | 1 240 / 1 241 (0,347 %) |
| Duelista 10 anos — individual / agrupado | 480 ms / 193 ms | 3 588 / 3 590 (0,328 %) |
| Excepcional 100 anos — individual / agrupado | 5 957 ms / 365 ms | 13 047 / 13 044 (0,098 %) |
| Agrupado 20–60 anos, demais perfis | 42–397 ms | ver docs/BALANCING.md |

### Navegador real (Chromium headless, build de produção)
Fluxo em 360, 768, 1024 e 1440 px: criar campanha → barra superior com rank e recursos →
ficha (7 abas) → laboratório (treino, simulação de 100 anos, comparação). Rolagem horizontal:
0 px em todas as abas e larguras. Erros de console: nenhum. Simulação de 100 anos no Web
Worker: 213–224 ms (≈330 ms de ponta a ponta). Campanha salva intacta após o laboratório.
Ajustes feitos após a verificação: rótulo "Energia mágica" na barra superior, texto duplicado
no painel de requisitos de rank, mensagem do histórico quando só há progresso fracionário.

Não verificado: Firefox, Safari, leitores de tela reais, dispositivos físicos fracos.

## Etapa 2 — execução de 03/12/2026 (v0.2.0)

| Verificação | Resultado |
|---|---|
| `npx tsc -b` | ✅ sem erros |
| `npm run lint` (0 avisos permitidos) | ✅ |
| `npm run test` | ✅ **115/115** (8 arquivos; 69 da etapa 1 mantidos, 2 ajustados à nova versão/fluxo) |
| `npm run build` | ✅ chunk principal 420 kB (134 kB gzip); seções da criação em chunks de 2–8 kB |
| `npm audit` | ✅ 0 vulnerabilidades; nenhuma dependência nova |

Suítes novas:
- `creationEngine.test.ts` (32): datas (idade, inexistentes, bissextos, nascimento posterior,
  situação escolar), atributos (todos 1 = 12, negativos/NaN/Infinity/texto, pontos, limites,
  sem exponencial), talentos (duplicados, inexistentes, incompatíveis/combinação excepcional,
  orçamento, personalizados, latentes, sem domínio, raros), família (IDs únicos, vínculos e
  referências, sem tragédia forçada, personalizada inválida, nomes sem repetição), aleatório
  (semente, bloqueios, regras, nenhum rascunho inválido em 30 sementes), criação (mínima,
  brasileira sem talentos, adulto, origem desconhecida, época, modos, normalização de texto) e
  **cenário de aceitação §39** completo.
- `creationFlow.test.tsx` (14): rascunho agrupado/recarga/descarte/corrompido, repositório local,
  migração de preferências, fluxo completo da interface até o painel, recuperação após recarga,
  confirmação de substituição, descarte, URL direta, bloqueio sem nome, teclado e foco, celular
  360 px, salvar e sair, modo econômico, separação da demonstração.

Navegador real (Chromium headless, build de produção, 360 e 1440 px): fluxo completo pelas 10
seções → campanha → recarga → "Continuar campanha" habilitado → ficha. Sem rolagem horizontal em
nenhuma seção, nenhum erro de console. Corrigidos na verificação: ícone do botão "Avançar"
quebrando linha, familiares gerados com nomes repetidos, capitular desalinhando o prólogo, e
redirecionamento indevido para "Nova campanha" ao iniciar a campanha (bug real, coberto por teste).

Não verificado: Firefox/Safari, leitores de tela reais, importação de retrato em navegador real
(o redimensionamento por canvas não roda no jsdom; só o caminho de erro é exercitado indiretamente).


## Etapa 1 — execução de 03/12/2026 (v0.1.0)

Ambiente: contêiner Linux, Node 22.23.5, npm 10.9.9, Chromium (Playwright) pré-instalado.

### Verificações automáticas

| Comando | Resultado |
|---|---|
| `npx tsc -b` (TypeScript estrito, inclui testes) | ✅ 0 erros |
| `npm run lint` (ESLint + jsx-a11y + react-hooks, `--max-warnings=0`) | ✅ 0 erros, 0 avisos |
| `npm run build` | ✅ concluído; chunk principal 370 kB (116 kB gzip), páginas em chunks separados |
| `npm run test` | ✅ **69/69 testes aprovados** em 6 arquivos |
| `npm audit` | ✅ 0 vulnerabilidades |

Os testes tratam qualquer `console.error` como falha (ver `src/tests/setup.ts`).

### Testes unitários e de componentes (Vitest + Testing Library)

| Arquivo | Testes | Cobertura |
|---|---:|---|
| `mainMenu.test.tsx` | 10 | renderização do menu, versão/etapa, "Continuar" desabilitado, modal de importação (abrir, fechar por botão e Escape, foco devolvido, foco preso), navegação para Nova campanha, Carregar (estado vazio), Enciclopédia, Configurações, Créditos, 404, botão de demonstração |
| `gameLayout.test.tsx` | 15 | quatro regiões, identificação da demonstração, recolher/expandir painel esquerdo (trilho), fechar/abrir contexto, seções recolhíveis, páginas de módulos futuros, item ativo, salvamentos vazio, campanha sem dados mostra "—", responsividade 360/768/1024 px (drawers, Escape, fechar ao navegar), separação demo × campanha |
| `settings.test.tsx` | 11 | troca de tema aplicada e persistida, tamanho narrativo, escala, contraste, densidade, animações/movimento, persistência após "recarga", opções futuras apenas informativas, restaurar padrões com confirmação, configurações dentro do jogo, armazenamento versionado (vazio, JSON corrompido, valores inválidos, versão futura, campos ausentes, recusa de dados inválidos) |
| `narrative.test.tsx` | 14 | capítulo com todos os tipos de bloco, capítulo de 300 parágrafos, escolhas rotuladas, indisponíveis com motivo/requisitos, confirmação de decisão irreversível, bloqueio quando ocupado, ação personalizada (contador, validação, limite, Ctrl+Enter, carregamento, envio duplicado, erro), modo demonstração sem consequências narrativas |
| `components.test.tsx` | 12 | Button, IconButton, Tabs (setas/Home/End), Tooltip (foco/Escape), retrato com fallback e erro de imagem, ResourceBar, StatCard, DataTable, Switch, SearchInput, Drawer, estados de feedback |
| `engine.test.ts` | 7 | rótulos de escolha, disponibilidade, tempo estimado, validação de ação, formatação, roadmap e registro de módulos |

### Verificação em navegador real (Chromium headless, build de produção)

Script de verificação executado contra `vite preview`, rotas `/`, `/demo`, `/campanha`,
`/configuracoes`, `/enciclopedia`, `/nova-campanha`, `/demo/modulo/grimorio`.

| Verificação | Resultado |
|---|---|
| Rolagem horizontal do documento em 360, 768, 1024 e 1440 px | ✅ nenhuma (0 px em todas as 28 combinações) |
| Erros/avisos de console, erros de página, requisições falhas | ✅ nenhum |
| Ordem de tabulação do menu principal | ✅ Nova campanha → Carregar → Importar → Enciclopédia → Configurações → Créditos → Explorar interface ("Continuar" desabilitado é pulado) |
| Tema persiste após recarregar a página | ✅ (`slytherin` mantido) |
| Inspeção visual de capturas (menu, painel demo, campanha vazia, diálogo de confirmação) | ✅ após ajustes descritos abaixo |

Problemas encontrados e corrigidos durante a verificação visual:
- Rótulos das barras de recursos truncados na barra superior → rótulo mantido só para leitores de tela (ícone + valor visíveis).
- Botão de recolher painel aparecendo no celular (conflito de classes `hidden`/`inline-flex`) → `max-md:hidden`.
- Dica de "Continuar campanha" quebrando o layout do botão → dica abaixo do rótulo.
- Títulos das seções do painel contextual truncados → espaçamento entre letras reduzido.

### Não verificado nesta etapa

- Leitores de tela reais (NVDA, VoiceOver): verificação feita apenas por papéis/nomes ARIA nos testes.
- Navegadores Firefox e Safari: apenas Chromium foi testado.
- Contraste medido por ferramenta automática (axe/Lighthouse) não foi executado.
