# Etapa 05/20 — Salvamento, memória persistente e histórico completo

Versão: **0.5.0** (banco `DB_SCHEMA_VERSION = 1`, memória `MEMORY_SCHEMA_VERSION = 1`, regras de
memória `MEMORY_RULES_VERSION = '0.5.0'`, exportação `wwrpg-campaign` v1; campanha continua v3).
Registro dos requisitos para retomar o trabalho em outra conversa. A especificação integral (151
seções) foi entregue pelo usuário; este arquivo resume cada seção e o estado **real**.

Legenda: ✅ implementado e testado · ◐ preparado/parcial (estrutura pronta, uso completo em etapa
futura) · ✗ não feito.

Referências: `docs/SAVE_SYSTEM.md`, `docs/MEMORY_SYSTEM.md`, `docs/DATA_SCHEMA.md`,
`docs/CONTEXT_RETRIEVAL.md`. Testes e medições: `docs/TESTS.md`.

## Blocos internos

| Bloco | Conteúdo | Estado |
|---|---|---|
| 5A | Banco IndexedDB (Dexie), repositório, migração do localStorage | ✅ |
| 5B | Campanhas, salvamento automático/manual, checkpoints, backups, ramificações, políticas | ✅ |
| 5C | Exportação, importação, integridade, recuperação | ✅ |
| 5D/5E | Memória estruturada, fatos, conhecimento, decisões, promessas, objetivos, diário | ✅ (NPCs ◐) |
| 5F/5G | Resumos, pesquisa, linha do tempo, recuperação seletiva e contexto | ✅ |
| 5H | Interface, testes, benchmarks, documentação | ✅ |

## Requisitos por seção

| § | Requisito | Estado | Onde |
|---|---|---|---|
| 1 | Continuidade; não quebrar etapas 1–4 | ✅ | 476 testes anteriores continuam passando (alguns atualizados por mudança pedida em §109) |
| 2–4 | Memória como fonte de verdade; motor tem autoridade | ✅ | `engine/memory/*`, contexto `TRUSTED_INSTRUCTIONS` |
| 5 | IndexedDB com Dexie; localStorage só para preferências | ✅ | `services/persistence/db.ts`, `database.ts` |
| 6 | Estrutura do banco | ✅ | `docs/DATA_SCHEMA.md` §2 |
| 7 | Identificadores estáveis | ✅ | ids derivados do motor/`operationId` |
| 8 | Isolamento entre campanhas | ✅ | chaves `[campaignId+id]`, prefixo nos índices · testes de isolamento |
| 9 | Múltiplas campanhas | ✅ | Carregar campanha (cartões), duplicar, arquivar, excluir |
| 10 | Troca de campanha ativa (finalizar, confirmar, liberar, carregar sob demanda) | ✅ | `campaignStore.load/close` (fila de gravação, bloqueio, relógio de jogo) |
| 11–12 | Salvamento automático a cada ação confirmada | ✅ | `saveState` transacional |
| 13 | Salvamento manual com nome e descrição | ✅ | Salvamentos → Criar salvamento |
| 14 | Campanha × slot; estratégia documentada | ✅ | instantâneo completo comprimido (consistência antes de otimização) — `SAVE_SYSTEM.md` §6 |
| 15 | Checkpoints automáticos (criação, avanços longos, períodos) | ✅ | `idbRepository`, `campaignStore` · `persistenceAcceptance.test.ts` |
| 16 | Restauração com backup prévio e aviso de política | ✅ | `restoreCheckpoint`, `restoreNotice` |
| 17 | Ramificações independentes | ✅ | `branchCampaign` |
| 18 | Regras por campanha (livre, checkpoints, permanente, personalizado) | ✅ | `policyFromRules` |
| 19 | Transações atômicas | ✅ | Dexie `transaction('rw', …)` |
| 20 | Registro de operações | ✅ | tabela `operations` |
| 21 | Idempotência | ✅ | `operationId` em estado, memória e importação |
| 22 | Fechamento inesperado | ✅ | operações `processing` → `interrupted` ao abrir |
| 23 | Concorrência entre abas | ✅ | Web Locks + revisão + BroadcastChannel; somente leitura |
| 24 | Versionamento | ✅ | `meta.versions` |
| 25 | Migrações em 7 passos | ✅ | `legacyImport.ts`, `recovery.retryMigration` |
| 26 | Campanhas antigas preservadas | ✅ | v1/v2/v3 → IndexedDB com original guardado · testes |
| 27–28 | Integridade e verificação | ✅ | `engine/memory/integrity.ts`, `recovery.validateCampaign` |
| 29 | Backups automáticos | ✅ | `pre-restore`, `pre-import`, `pre-migration` |
| 30–31 | Recuperação e modo de recuperação | ✅ | `/recuperacao/:id` |
| 32–33 | Exportação e formato | ✅ | `transfer.ts`, `DATA_SCHEMA.md` §6 |
| 34 | Importação em 11 passos | ✅ | `/importar` |
| 35 | Conflitos (nova, cópia, substituir) | ✅ | `commitImport` |
| 36 | Transferência entre dispositivos sem nuvem; aviso de navegadores separados | ✅ | textos em Importar e Salvamentos · teste §141 |
| 37–38 | Limites e gerenciamento de armazenamento | ✅ | aba Armazenamento; erro `quota` tratado |
| 39 | Exclusão com confirmação detalhada | ✅ | cartão → Excluir (contagens) |
| 40 | Arquivamento (somente leitura) | ✅ | cartão → Arquivar |
| 41–45 | Camadas de memória; arquivo histórico permanente | ✅ | `deriveArchive` em cada `saveState` |
| 46–47 | Memórias e conhecimento individuais de NPCs | ◐ | estrutura (dono, `knownBy`, crença); NPCs autônomos na etapa 9 |
| 48 | Memória não é verdade absoluta | ✅ | grau de verdade + confiança |
| 49–51 | Estrutura, importância, relevância | ✅ | `relevance.ts` |
| 52 | Esquecimento de NPCs | ◐ | estados de acesso (`set-memory-access`); regras de esquecimento na etapa 9 |
| 53 | Memórias fixadas | ✅ | fixar no detalhe |
| 54–56 | Fatos com validade e contradições | ✅ | `facts.ts` |
| 57–59 | Decisões, consequências, rastreabilidade causal | ✅ | `refs` tipadas, "citado por" |
| 60 | Promessas | ✅ | resolução com evidência real · testes 1991→2050 |
| 61 | Compromissos (fonte única: agenda) | ✅ | Memórias → Compromissos |
| 62 | Objetivos definidos pelo jogador | ✅ | Memórias → Objetivos |
| 63 | Histórico de projetos (abandonado continua abandonado) | ✅ | arquivo + regra de contexto |
| 64 | Histórico de rotinas | ✅ | categoria `routine-change` da linha do tempo arquivada |
| 65 | Histórico de atributos | ✅ | eventos de progressão e ranks arquivados; atributos inicial/final nos resumos |
| 66 | Histórico de conhecimento | ◐ | comando `record-knowledge`; conhecimento mecânico (etapa 3) ainda não gera registro por mudança |
| 67 | Histórico de relacionamentos | ◐ | tipo `relationship-event`; relacionamentos na etapa 9 |
| 68 | Personagens conhecidos | ✅ | Memórias → Pessoas (família + `person`) |
| 69 | Objetos importantes | ◐ | tipo `item` e comando; sem tela própria (inventário na etapa 12) |
| 70 | Conquistas e marcos | ✅ | conquistas derivadas de rank |
| 71–72 | Diário e anotações pessoais | ✅ | Diário → Anotações; edição com histórico |
| 73–75 | Capítulos, arcos, resumos de capítulos | ◐ | estrutura, texto integral separado, tela com estado vazio honesto; capítulos reais na etapa 6 |
| 76–77 | Resumos de período e hierarquia | ✅ | `summarizePeriod`, Diário → Resumos |
| 78 | Compactação técnica × sumarização | ✅ | gzip nos checkpoints; agregados nos resumos; origens preservadas |
| 79 | Retenção | ✅ | `applyRetention` (fixados e manuais nunca removidos) |
| 80–82 | Pesquisa, filtros, índice | ✅ | `_terms/_ents/_tags`; Diário → Pesquisa |
| 83–90 | Recuperação seletiva, relevância, diversidade, obrigatórias, contexto, orçamento, separação | ✅ | `CONTEXT_RETRIEVAL.md` · `memory.test.ts` |
| 91–92 | Visibilidade e spoilers | ✅ | `visibility.ts`; segredos fora da pesquisa |
| 93–95 | Segurança narrativa, autoridade do motor, anti-alucinação | ✅ | `untrusted: true`, `AI_ALLOWED_MEMORY_COMMANDS` |
| 96–97 | Histórico de alterações e correções | ✅ | tabela `changes` |
| 98 | Linha do tempo | ✅ | Diário → Linha do tempo |
| 99–100 | Interface de campanhas e cartões | ✅ | `/carregar` |
| 101 | Indicador de salvamento | ✅ | `SaveIndicator` (11 estados) |
| 102 | Interface de salvamentos | ✅ | `/campanha/salvamentos` |
| 103–108 | Memória, diário, capítulos, promessas, pesquisa, navegação entre registros | ✅ (capítulos ◐) | `pages/records/*` |
| 109 | Cada opção do menu abre a página e a aba corretas | ✅ | `?aba=`; Ficha → Identidade, Atributos → Atributos · `savesInterface.test.tsx` |
| 110–111 | Contraste e responsividade | ✅ | auditoria em Chromium (ver `TESTS.md`) |
| 112 | Modo econômico não reduz memória | ✅ | modo econômico é só visual |
| 113 | Carregamento sob demanda | ✅ | estado sem registros; capítulos e checkpoints só ao abrir; Dexie em chunk separado |
| 114 | Cache | ◐ | sem cache dedicado: medições não mostraram necessidade; o estado confirmado em memória é a única cópia ativa |
| 115–116 | Desempenho e arquivos grandes | ✅/◐ | gravação em lotes; a prévia de importação mantém o arquivo em memória (limite 64 MB) |
| 117–118 | Segurança de importação e privacidade | ✅ | sem `eval`, sem HTML, sem credenciais, sem servidores |
| 119–121 | Arquitetura, modelos, serviços | ✅ | `docs/ARCHITECTURE.md` |
| 122–139 | Testes e cenários de aceitação | ✅ | `persistence`, `memory`, `persistenceAcceptance`, `centuryAcceptance`, `savesInterface` |
| 140 | Cem anos (dados simulados marcados) | ✅ | `bench/centuryDataset.ts`, `centuryAcceptance.test.ts` |
| 141 | Transferência | ✅ | `centuryAcceptance.test.ts` |
| 142–143 | Benchmarks reais e metas | ✅/◐ | `npm run bench:memory` (Node + fake-indexeddb); 100 a 10 000 registros e cem anos medidos; 100 000 registros não concluiu em 40 min (sem números) |
| 144 | Testes de interface | ✅ | `savesInterface.test.tsx` + auditoria Chromium |
| 145 | Limites da etapa | ✅ | nada da etapa 6+ implementado |
| 146 | Documentação | ✅ | este arquivo e os listados acima |

## Problemas encontrados e corrigidos durante a etapa

- `executeMemoryCommand` perdia campos comuns quando `tags` estava ausente (ZodError em `at`).
- Blob do jsdom sem `text/arrayBuffer/stream` → `blobToBytes`/`bytesStream` com alternativa.
- Pesquisa lenta: `distinct()` do Dexie em índice multiEntry custava ~700 ms para 1 250 linhas;
  trocado por chaves primárias + deduplicação + `bulkGet` (≈ 30–40 ms no mesmo cenário).
- Texto de anotações aparecia duas vezes no detalhe do registro.

## Ponto de retomada

Etapa 5 concluída. Não há trabalho interrompido. A etapa 6 só começa com autorização explícita.
