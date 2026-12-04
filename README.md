# Wizarding World RPG

**Simulador de vida bruxa** — RPG narrativo de navegador, sandbox e mundo persistente.
Projeto de fã para uso pessoal, sem finalidade comercial. Não afiliado a J.K. Rowling ou
Warner Bros.

Versão **0.10.0** · Etapa **10/20** (Hogwarts como instituição viva: disciplinas, professores e vida escolar).

## Requisitos

- Node.js 20.19+ ou 22.12+ (testado com Node 22.23)
- npm 10+

## Instalação e execução

```bash
npm install
```

```bash
npm run dev
```

Abra o endereço exibido (normalmente http://localhost:5173).

## Comandos

| Comando | Descrição |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run local` | servidor de desenvolvimento abrindo o navegador (usado pelo `INICIAR-RPG.bat`) |
| `npm run build:pages` | build para o GitHub Pages (`/rpg-HP/`, com `404.html`) |
| `npm run build` | verificação de tipos + build de produção em `dist/` |
| `npm run preview` | serve o build de produção |
| `npm run test` | testes unitários e de componentes (Vitest) |
| `npm run test:watch` | testes em modo observação |
| `npm run lint` | ESLint (inclui regras de acessibilidade) |
| `npm run typecheck` | somente TypeScript |
| `npm run bench:time` | medições do motor temporal |
| `npm run bench:memory` | medições de salvamento, pesquisa, contexto, exportação e importação (Node + fake-indexeddb, dados simulados) |
| `npm run audit:contrast` | auditoria de contraste em Chromium (servir o build com `npx vite preview --port 4173`) |
| `BENCH=1 npx vitest run src/tests/mechanicsSimulation.test.ts --silent=false` | simulações longas com tempos reais impressos |

## Testando o motor de progressão (etapa 3)

- **Laboratório:** Configurações → "Abrir laboratório (teste)" ou `/laboratorio`. Usa somente
  personagens fictícios em memória e nunca grava nada: prévia detalhada de treino (fatores,
  ganho por atributo, energia, fadiga), ações mágicas genéricas, sono/revisão, simulação de
  até 100 anos (em Web Worker) e comparação com níveis de informação.
- **Ficha:** na campanha, "Ficha de personagem" ou "Atributos" mostra atributos, rank,
  condições, progresso, avaliações e histórico calculados pelo motor.
- **Testes:** `npx vitest run src/tests/mechanics` (81 testes do motor).
- Fórmulas e resultados: `docs/BALANCING.md`.

## Testando o tempo e as rotinas (etapa 4)

- **Rotinas:** na campanha, "Rotinas" → "Nova rotina" ou "Modelos"; a aba "Métodos de treino"
  cria métodos e sequências de fases (uma rotina por fase, em ciclo de N dias).
- **Agenda:** "Calendário" mostra ano, mês, semana e dia; olhar não passa o tempo.
- **Avanços:** "Tempo" → escolha a duração ou o destino, veja a prévia (planejamento ×
  estimativa) e avance; acima de 30 dias pede confirmação e mostra progresso cancelável.
- **Testes:** `npx vitest run src/tests/time` · desempenho: `npm run bench:time`.
- Regras: `docs/TIME_SYSTEM.md` e `docs/GAME_RULES.md`.

## Salvamentos, backups, exportação e importação (etapa 5)

- **Salvamento automático:** toda ação confirmada é gravada no IndexedDB deste navegador. O
  indicador da barra superior mostra o estado real (salvo, salvando, falha, conflito com outra aba…).
- **Salvamentos manuais e checkpoints:** na campanha, "Salvamentos" → "Criar salvamento". Checkpoints
  automáticos aparecem na criação, antes/depois de avanços maiores que 7 dias e a cada 30 dias do
  mundo. Cada ponto pode ser restaurado, renomeado, fixado, verificado, ramificado ou excluído,
  conforme a regra de salvamento da campanha.
- **Backups:** criados sozinhos antes de restaurar, importar substituindo e migrar.
- **Exportar:** "Salvamentos" → "Exportar campanha" (ou "Mais ações" no cartão em "Carregar
  campanha"). Gera `<nome>-<data>.wwrpg.json.gz`. Guarde esse arquivo: é a cópia de segurança mais
  confiável, porque o navegador pode apagar dados locais quando falta espaço.
- **Importar:** Menu principal → "Importar salvamento" (`/importar`). O arquivo é validado e você
  vê uma prévia antes de gravar; escolha nova campanha, cópia ou substituir (com backup).
- **Outro aparelho/navegador:** salvamentos não são compartilhados automaticamente. Exporte num,
  transfira o arquivo e importe no outro. Não há nuvem nem conta.
- **Campanhas antigas** (0.2–0.4, no localStorage) são migradas automaticamente na primeira
  abertura; o original fica guardado como anexo da campanha.
- **Recuperação:** campanhas danificadas abrem em `/recuperacao/<id>` com diagnóstico, checkpoints
  verificados, restauração técnica e exportação de diagnóstico.
- **Diário e Memórias:** linha do tempo, anotações, resumos, pesquisa, pessoas, promessas,
  compromissos, objetivos, projetos e descobertas — só com o que o protagonista conhece.
- Testes: `npx vitest run src/tests/persistence src/tests/memory src/tests/century src/tests/savesInterface`.
- Detalhes: `docs/SAVE_SYSTEM.md`, `docs/MEMORY_SYSTEM.md`, `docs/DATA_SCHEMA.md`,
  `docs/CONTEXT_RETRIEVAL.md`.

## Jogando a história (etapa 6)

1. Crie ou carregue uma campanha e abra **História** → "Começar a história".
2. Escolha uma das opções ou escreva uma ação livre (automático, ação, fala ou pedido ao mestre).
3. "Outras opções", "Regenerar descrição", "Próxima cena" e "Concluir capítulo" ficam abaixo das escolhas.
4. Preferências da narrativa e o provedor do narrador ficam em **Configurações**. O narrador local
   não precisa de internet; a IA externa é opcional e usa o proxy de `server/` (ver `server/README.md`).

## Narrador com IA local (WebLLM, etapa 7.1)

> **Fora do Claude:** o download de modelos não funciona na visualização do Claude (a política de
> segurança de lá bloqueia o Hugging Face). Instruções para Windows/Chrome e GitHub Pages em
> [`docs/EXECUTAR_FORA_DO_CLAUDE.md`](docs/EXECUTAR_FORA_DO_CLAUDE.md). No Windows, basta dar dois
> cliques em `INICIAR-RPG.bat`.

O mestre pode usar um modelo de linguagem rodando **no seu navegador** (WebGPU), sem chave e sem
custo. Nada é baixado sem confirmação.

1. Rode o jogo localmente (`npm run dev`) e abra no Chrome ou Edge com WebGPU.
2. Teste o computador em `/laboratorio/webllm` (compatibilidade, download autorizado, bateria de
   testes e relatório exportável).
3. Em Configurações → "Narrador e inteligência artificial", escolha WebLLM e carregue um modelo em
   "Gerenciar modelos". Sem modelo carregado, o narrador local continua funcionando.

Detalhes: `docs/WEBLLM_INTEGRATION.md`.

## Estrutura

```
docs/        ARCHITECTURE, BALANCING, ETAPA_03, GAME_RULES, LORE, ROADMAP, TESTS
public/      favicon e texturas locais
src/
  app/         rotas, layout raiz, metadados
  components/  ui, feedback, narrative, layout, navigation, decor, forms, character, mechanics
  pages/       menu, creation, campaign, encyclopedia, settings, saves, modules, lab
  engine/      regras puras (narrativa, criação, mecânica/progressão)
  data/        registros, criação, regras do motor, enciclopédia, demonstração, roadmap
  services/    armazenamento, migrações, validação, laboratório
  workers/     simulação longa do laboratório
  stores/      estado global (Zustand)
  hooks/ types/ utils/ styles/ tests/
CLAUDE.md          instruções permanentes do projeto
PROJECT_STATUS.md  estado atual
CHANGELOG.md       histórico
```

Detalhes em `docs/ARCHITECTURE.md`.

## Limitações atuais

- Salvamentos ficam no IndexedDB deste navegador; sem IndexedDB (alguns modos privados), nada é
  salvo e a interface avisa. Sincronização entre aparelhos só por exportação/importação manual.
- NPCs têm memória, conhecimento e objetivos próprios (etapa 9); cartas e visitas fora da escola
  ainda não existem, então fora de Hogwarts só a família está por perto.
- O narrador local usa frases curtas e lugares genéricos originais; a IA externa é opcional e não
  foi testada contra um modelo real (exige credenciais no proxy).
- A passagem do tempo é jogável (agenda, rotinas, projetos, avanços) e os NPCs vivem em segundo
  plano (etapa 9); não há envelhecimento biológico (etapa 19).
- Feitiços, duelos, poções, quadribol e comércio são narrados como tentativa; os sistemas completos
  chegam nas etapas 11–16.
- Módulos da navegação marcados com "Etapa N" abrem apenas páginas informativas.
- Testado em Chromium; Firefox, Safari e leitores de tela reais ainda não foram verificados.

## Narrativa por capítulos (etapa 7.2)

Na História, "Continuar a história" (ou "Próximo") narra até o próximo ponto de decisão: a chegada a
Hogwarts, a Seleção (o motor decide a casa), o banquete e a vida escolar. Peça tempo em linguagem
natural ("pule para as férias de Natal"). "Modo leitura" recolhe os painéis. Guias em
`docs/CHAPTER_BASED_NARRATIVE.md`.

## Linha do tempo e história alternativa (etapa 8)

- Na campanha, **Mundo → Linha do tempo** mostra a história como o protagonista a conhece:
  passado público, notícias recebidas, suas ações e o que mudou. A aba **Comparar com os livros**
  fica desligada até você ligar em **Configuração** (contém spoilers).
- Na história, notícias aparecem como cenas e oportunidades reais viram decisões ("agir" ou
  "deixar para lá"). Testes: `npx vitest run src/tests/history`.

## Vida social e relacionamentos (etapa 9)

- Na campanha, **Vida social → Relacionamentos** lista quem você conhece e quem está por perto. A
  ficha mostra como a pessoa vê você (em faixas; números só com a opção na Configuração) e permite
  conversar, estudar junto, ajudar, provocar, pedir desculpas, prometer, contar algo que você sabe ou
  convidar para sair (sempre respeitando idade e autoridade).
- As pessoas vivem sozinhas: estudam, fazem amigos, brigam, espalham boatos e às vezes tomam a
  iniciativa com você (vira uma cena na História, que você aceita ou recusa).
- Testes: `npx vitest run src/tests/social`. Guias: `docs/ETAPA_09.md` e `docs/NPC_*.md`.

## Hogwarts (etapa 10)

- Na campanha, **Hogwarts** mostra a escola como ela está na data do seu jogo: disciplinas com as
  unidades do currículo e o que você já domina (teoria e prática separadas), horários reais da sua turma,
  professores da época, colegas, provas marcadas, boletim, biblioteca, pontos das casas e Taça, clubes,
  histórico e configuração (`?aba=`).
- As aulas entram sozinhas como rotinas e passam com o tempo; faltar não ensina. Planos de estudo,
  optativas, pedidos ao professor e empréstimos de livros são ações reais. Avanços longos passam pelos
  marcos do ano (provas, resultados, início do ano seguinte) sem você precisar fazer nada.
- Na História, escreva coisas como "estudar todas as matérias hoje à noite" ou "pedir ajuda ao professor
  de Poções": o jogo resolve pelos motores ou pergunta o que falta.
- Testes: `npx vitest run src/tests/school`. Guias: `docs/ETAPA_10.md`, `docs/EDUCATION_SYSTEM.md` e afins.
