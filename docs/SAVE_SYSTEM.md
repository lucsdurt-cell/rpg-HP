# Sistema de salvamento (etapa 5)

Documento de referência do salvamento, dos checkpoints, dos backups, da exportação/importação e da
recuperação. Formatos de dados em `docs/DATA_SCHEMA.md`; memória em `docs/MEMORY_SYSTEM.md`.

## 1. Onde os dados ficam

- **IndexedDB** (banco `wwrpg`, Dexie 4) guarda campanhas, estados, checkpoints, memórias,
  capítulos, histórico de alterações, diário de operações, migrações e anexos.
- **localStorage** guarda apenas preferências visuais (`wwrpg:preferences`), o rascunho da criação,
  o identificador da última campanha (`wwrpg:last-campaign`) e a marca de migração concluída
  (`wwrpg:legacy-migrated`). Campanhas das etapas 2–4 que estavam no localStorage são migradas
  automaticamente (seção 9).
- Sem IndexedDB (modo privado restritivo, navegador antigo) o jogo usa o repositório
  `unavailable`: avisa honestamente que nada pode ser salvo, carregado ou importado.
- Nada é enviado a servidores. Não há telemetria. Exportar é a única forma de copiar dados para fora.

## 2. Salvamento automático

- Toda ação confirmada pelo motor (comandos de progressão via `executeCommand`, comandos de tempo
  via `executeTimeCommand`, avanços) grava o estado **inteiro e validado** numa única transação
  (`saveState`). Não existe gravação parcial: ou o estado novo é confirmado inteiro, ou o anterior
  permanece.
- Cada estado tem `revision`. Uma gravação informa a revisão esperada; se outra aba gravou antes,
  a gravação é recusada (`conflict`) em vez de sobrescrever.
- Gravações são **idempotentes** por `operationId`: repetir a mesma operação não duplica nada.
- As gravações de uma campanha são serializadas (fila por campanha) para nunca se cruzarem.
- A soma de verificação (cyrb53) do estado é guardada e conferida ao abrir.
- O mesmo `saveState` deriva o **arquivo histórico** (acontecimentos, ranks, projetos,
  compromissos que saem da janela recente do estado) para a memória permanente.

### Indicador de salvamento

A barra superior mostra o estado real: `Salvo`, `Salvando…`, `Alterações não salvas`, `Gravação
pendente`, `Falha ao salvar` (com motivo), `Conflito com outra aba`, `Somente leitura`,
`Recuperação necessária`, `Armazenamento indisponível` e `Demonstração (nunca salva)`. Estados
críticos aparecem também no celular. Nunca é só cor: ícone + texto.

## 3. Várias abas

- Bloqueio por campanha com Web Locks: a primeira aba é a escritora; as outras abrem em **somente
  leitura** e explicam o motivo. Sem Web Locks, o controle por revisão continua impedindo perdas.
- BroadcastChannel avisa as outras abas quando uma campanha é gravada, renomeada ou excluída; a
  aba leitora relê o estado.

## 4. Operações longas e interrupções

- Avanços de tempo registram uma operação `processing` no diário (`operations`) antes de começar e
  a finalizam como `committed`, `cancelled` ou `interrupted`.
- Ao abrir uma campanha, operações que ficaram `processing` (aba fechada, queda de energia) são
  marcadas `interrupted` e informadas ao jogador; o estado usado é sempre o último confirmado.

## 5. Políticas (regra "Salvamento" da criação)

| Regra na criação | Modo | Salvamentos manuais | Restaurações voluntárias | Ramificações | Retenção (auto / backups) |
|---|---|---|---|---|---|
| Livre | `free` | sim | ilimitadas | sim | 8 / 6 |
| Checkpoints | `restricted` | sim | até 5 | sim | 6 / 6 |
| Permanente | `hardcore` | não | nenhuma | não | 3 / 4 |
| Personalizado | `custom` | sim | ilimitadas | sim | 8 / 6 |

No modo permanente, **backups técnicos continuam existindo** para proteger contra corrupção; a
restauração técnica só é oferecida pela tela de recuperação quando o estado está danificado.

## 6. Checkpoints e backups

Tipos (`CHECKPOINT_KIND_IDS`):

| Tipo | Quando | Fixado |
|---|---|---|
| `creation` | ao criar a campanha | sim |
| `manual` | "Criar salvamento" (nome e descrição) | não |
| `pre-advance` / `post-advance` | avanços maiores que 7 dias do mundo | não |
| `period` | a cada 30 dias do mundo de jogo salvo (base: último período/criação/pós-avanço) | não |
| `auto` | reservado para checkpoints automáticos genéricos | não |
| `pre-restore` | backup antes de restaurar | — |
| `pre-import` | backup antes de importar substituindo | — |
| `pre-migration` | backup antes de migrar formato | — |
| `pre-delete` | reservado | — |

- Um checkpoint é um **instantâneo completo** (estado + memórias + capítulos + alterações) em JSON
  comprimido com gzip nativo quando o navegador oferece `CompressionStream`, com soma de
  verificação. O cabeçalho (`checkpoints`) é leve; o conteúdo (`checkpointBlobs`) só é lido ao
  restaurar ou verificar.
- Ações na tela Salvamentos: restaurar, renomear/descrever, fixar/desafixar, criar ramificação,
  verificar e excluir (fixados precisam ser desafixados antes).
- **Retenção:** depois de cada novo checkpoint, os automáticos e backups mais antigos além do
  limite da política são removidos; se os restantes ainda passarem do orçamento da política
  (60 MB livre/personalizado, 40 MB checkpoints, 30 MB permanente), os automáticos mais antigos
  saem primeiro, mantendo sempre pelo menos um. **Fixados e manuais nunca são removidos
  automaticamente.**

## 7. Restauração e ramificação

- Restaurar cria antes um backup `pre-restore` do estado atual, substitui estado e memórias pelo
  instantâneo (transação única), incrementa `restoresUsed` (restauração voluntária) e relê a
  campanha aberta.
- Ramificar cria uma **nova campanha independente** a partir de um checkpoint, registrando a origem
  (`branch.fromCampaignId`, `fromCheckpointId`). A original não muda.

## 8. Exportação e importação

- **Exportar** (`wwrpg-campaign` v1): metadados, instantâneo completo, checkpoints e anexos
  opcionais; gzip opcional; soma de verificação do conteúdo. Chaves com aparência de credencial
  (`api_key`, `token`, `senha`, …) são recusadas na exportação e na importação.
- **Importar** (tela `/importar`): leitura → verificação de formato e versão → limites (64 MB de
  arquivo, 256 MB expandido, profundidade 48, 600 mil registros, textos até 250 mil caracteres) →
  validação por esquema → migração se necessário → **prévia** (nome, protagonista, data, rank,
  contagens, avisos) → escolha: nova campanha, cópia (novo id) ou substituir (com backup
  `pre-import`) → gravação em transação única.
- O arquivo é dado: nada é executado, não há `eval`, HTML nunca é renderizado.
- Arquivos de versão futura, corrompidos, com soma divergente ou fora dos limites são recusados sem
  gravar nada.

## 9. Migrações

- Campanhas das etapas 2 (v1), 3 (v2) e 4 (v3) no localStorage são migradas para o IndexedDB uma
  vez, ao abrir o banco. O original é guardado como anexo `legacy-original-<data>`, a migração é
  registrada em `migrations`, e a chave do localStorage só é removida depois do sucesso.
  Falhas ficam no localStorage e são registradas; nada é apagado.
- Mudanças futuras de formato seguem a mesma regra: backup `pre-migration`, registro, validação.
- A tela de recuperação permite **tentar a migração novamente**.

## 10. Integridade e recuperação

- "Verificar integridade" valida o esquema, a soma de verificação, referências, ids duplicados,
  cronologia, limites, operações interrompidas e contradições estruturais; nunca corrige sozinho.
- Campanha com estado ilegível é marcada `damaged` e abre na tela `/recuperacao/:id`, que mostra:
  diagnóstico, checkpoints com saúde verificada, o último válido, possível perda (diferença de
  datas) e as ações: restauração técnica, nova tentativa de migração, exportar diagnóstico
  (`diagnostico-<id>.json`, sem conteúdo narrativo) e abrir mesmo assim quando possível.

## 11. Armazenamento

A aba Armazenamento mostra a estimativa do navegador (`navigator.storage.estimate`) quando
existe, se o armazenamento é persistente e o uso por campanha (estado, pontos, fixados, registros).
"Pedir armazenamento persistente" chama `navigator.storage.persist()`; o navegador decide.
Nenhum navegador garante guardar dados para sempre: **exporte campanhas importantes**.

## 12. Limitações conhecidas

- Checkpoints são instantâneos completos (simples e robustos); campanhas com muitos registros têm
  checkpoints proporcionalmente maiores. Não há checkpoint incremental.
- A prévia de importação mantém o arquivo inteiro em memória (limite de 64 MB).
- Testado em Chromium (Playwright) e em Node com fake-indexeddb; Firefox/Safari não verificados.
