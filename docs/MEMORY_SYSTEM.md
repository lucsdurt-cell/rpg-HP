# Memória persistente e histórico (etapa 5)

A memória é a fonte de verdade de **o que aconteceu, quem sabe o quê e o que foi prometido**. O
estado mecânico (etapas 3–4) continua sendo a autoridade sobre atributos, recursos, tempo e
agenda; a memória registra e nunca altera o estado por conta própria.

Código: `src/engine/memory/*` (regras puras), `src/services/persistence/memoryDb.ts` (consultas e
gravação), `src/data/rules/memoryRules.ts` (parâmetros versionados, `MEMORY_RULES_VERSION`).

## 1. Registro comum

Todo registro (`entries`) tem a mesma casca: `id`, `campaignId`, `kind`, `seq`, `at` (minuto do
mundo ou `null`), `title`, `text`, `importance` (`trivial` → `fundamental`), `pinned`,
`visibility`, `entities`, `tags`, `location`, `refs` (ligações tipadas: causa, origem, resultado,
menciona, parte de, substitui, sobre, resolve), `source` (motor, jogador, narrativa, sistema,
importação, migração, demonstração), `rev` (revisão do registro), datas técnicas, `schemaVersion`
e `data` específico do tipo.

Tipos: lembrança (`memory`), conhecimento, fato, acontecimento, decisão, consequência, promessa,
objetivo, diário (`journal`), capítulo, arco, resumo, pessoa conhecida, objeto, conquista e
evento de relacionamento.

## 2. Comandos

A memória muda **somente** por `executeMemoryCommand` (validado com Zod, idempotente por
`operationId`, com origem). Comandos: `record-memory`, `record-knowledge`, `record-fact`,
`record-event`, `record-decision`, `record-consequence`, `resolve-consequence`, `record-promise`,
`resolve-promise`, `record-objective`, `set-objective-state`, `create-note`, `edit-note`,
`set-pinned`, `set-memory-access`, `record-person`, `record-item`, `record-relationship-event`,
`propose-summary`.

- **IA (etapa 6+):** só `record-memory`, `record-knowledge`, `record-person` e `propose-summary`
  (`AI_ALLOWED_MEMORY_COMMANDS`). Ela não cria fatos, não resolve promessas, não apaga nada.
- Campanha em somente leitura (outra aba) recusa comandos da interface.

## 3. Arquivo histórico automático

A cada `saveState`, `deriveArchive` compara o estado anterior com o novo e copia para a memória,
com ids derivados dos ids do motor (idempotente): acontecimentos da linha do tempo, mudanças de
rank, mudanças de estado de projetos (inclusive **abandonado**), compromissos concluídos/perdidos e
marcos. O estado mantém só uma janela recente; o que sai dela já está no arquivo permanente.

## 4. Visibilidade (`engine/memory/visibility.ts`)

Níveis: `public`, `protagonist`, `specific` (só quem está em `knownBy`), `partial` (título
público, sem conteúdo), `private` (só o dono), `secret` (só quem sabe) e `admin`.

Observadores: jogador, protagonista, NPC, narrador e administrador. O jogador vê o que o
protagonista conhece + as próprias notas, ajustado pela regra de spoilers da campanha
(`immersion`, `canon-allowed`, `full`).

- **Segredos nunca casam na pesquisa** para quem não os conhece: a correspondência é refeita sobre o
  texto autorizado, não sobre o índice.
- A interface **não mostra contagens de registros ocultos** (revelaria que segredos existem).
- **Notas do jogador** (`player-note`) são externas: nenhum personagem as conhece, nem o protagonista.
- Lembranças pertencem ao dono; outro personagem só as vê se estiver em `knownBy`.

## 5. Promessas

- Estados: ativa, cumprida, quebrada, cancelada, expirada, impossível.
- **O tempo sozinho não apaga promessas.** Sem prazo, nunca expiram; com prazo, só expiram depois
  dele. Cumprir/quebrar exige evidência que **exista** em registros da campanha
  (`missing-evidence` caso contrário). Correções ficam marcadas como correção.
- Uma promessa de 1991 continua ativa e aparece no contexto em 2050 se a pessoa estiver presente
  (teste com 3 000 registros intermediários).

## 6. Projetos abandonados

O estado do projeto vive na agenda (etapa 4); a memória guarda cada mudança. Lembrar um projeto
abandonado **não o retoma**: a regra de contexto da situação `project` diz isso explicitamente.

## 7. Diário e anotações

- Diário automático (relatórios e acontecimentos), narrativo (etapa 6), notas do jogador e notas do
  personagem. Edições de notas ficam no histórico de alterações (antes → depois, com motivo).
- Capítulos têm resumo estruturado no registro e o **texto integral** em `bodies`, carregado só ao
  abrir. Capítulos de teste levam `demo: true` e nunca são apresentados como narrativa.

## 8. Resumos hierárquicos

`summarizePeriod` (regras, sem IA) gera resumos de dia, semana, mês, ano, ano letivo, década, era,
vida ou período personalizado: destaques (ligados aos registros de origem), decisões, promessas,
projetos, descobertas, consequências pendentes e **agregados** de atividades repetitivas (ex.:
"Treino: 1 000×"). Resumos menores apontam para o maior (`parentId`). **Registros de origem nunca são
substituídos pelo resumo.**

## 9. Fatos e contradições

Fatos têm validade temporal (`validFrom`, `validTo`) e estado (atual, histórico, substituído,
invalidado, desconhecido). Fatos exclusivos encerram o anterior ao registrar um novo valor.
Contradições estruturais são detectadas e registradas, nunca "explicadas" pelo sistema.

## 10. Interface

- **Diário** (`/campanha/diario`): linha do tempo (dia/mês/ano/década/arco, importância mínima,
  período, paginação), capítulos, anotações, resumos (gerar por período; link para relatórios de
  Tempo) e pesquisa.
- **Memórias** (`/campanha/memorias`): recentes, importantes, pessoas (família da criação +
  pessoas conhecidas), promessas (filtro por estado, registrar promessa, resolver com evidência),
  compromissos (da agenda, sem cópia), objetivos (definidos pelo jogador), projetos (da agenda),
  descobertas, acontecimentos e anotações.
- Detalhe do registro com navegação por referências e "citado por", pilha de voltar, fixar,
  histórico de alterações.
- Abas sincronizadas com a URL (`?aba=`), para cada link abrir a aba certa.

## 11. Limitações

- NPCs autônomos (etapa 9) ainda não geram memórias próprias; a estrutura (dono, `knownBy`,
  crenças com grau de verdade e confiança, acesso enfraquecido/esquecido/alterado) já existe.
- Capítulos narrativos completos chegam com o mestre narrativo (etapa 6).
- Pesquisa por prefixo de palavra normalizada (sem acentos); não há busca semântica.
