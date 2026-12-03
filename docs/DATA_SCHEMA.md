# Esquema de dados (etapa 5)

Todos os formatos são validados com Zod em `src/services/validation/*Schemas.ts`. Todo registro
persistente tem `schemaVersion` (ou pertence a uma tabela cuja versão é `DB_SCHEMA_VERSION`).

## 1. Versões

| Item | Constante | Valor atual |
|---|---|---:|
| Banco IndexedDB (Dexie) | `DB_SCHEMA_VERSION` | 1 |
| Campanha (`CampaignRecord`) | `CAMPAIGN_SCHEMA_VERSION` | 3 |
| Registros de memória | `MEMORY_SCHEMA_VERSION` | 1 |
| Regras de memória/contexto | `MEMORY_RULES_VERSION` | 0.5.0 |
| Arquivo de exportação | `EXPORT_FORMAT` / `EXPORT_FORMAT_VERSION` | `wwrpg-campaign` / 1 |

Cada campanha guarda em `meta.versions`: versão do app, do esquema, das regras, da memória e dos
dados canônicos — para saber com o que cada salvamento foi feito.

## 2. Tabelas do banco `wwrpg`

Chaves compostas `[campaignId+id]` garantem o isolamento; índices de pesquisa levam o prefixo
`campaignId|`.

| Tabela | Chave | Índices | Conteúdo |
|---|---|---|---|
| `campaigns` | `id` | `lifecycle`, `updatedAt` | `CampaignMeta` (cartões, política, integridade, revisão, `memorySeq`, tamanho) |
| `states` | `campaignId` | — | `{ revision, savedAt, checksum, data: CampaignRecord }` — estado confirmado único |
| `checkpoints` | `[campaignId+id]` | `campaignId`, `[campaignId+createdAt]`, `kind` | cabeçalho leve |
| `checkpointBlobs` | `[campaignId+id]` | `campaignId` | instantâneo (JSON ou gzip) |
| `entries` | `[campaignId+id]` | `campaignId`, `[campaignId+kind]`, `[campaignId+at]`, `[campaignId+kind+at]`, `[campaignId+seq]`, `*_terms`, `*_ents`, `*_tags` | registros de memória + índices derivados |
| `bodies` | `[campaignId+id]` | `campaignId` | texto integral de capítulos |
| `changes` | `[campaignId+id]` | `campaignId`, `[campaignId+targetId]`, `[campaignId+seq]` | histórico de alterações (antes → depois, motivo, origem) |
| `operations` | `[campaignId+id]` | `campaignId`, `[campaignId+state]`, `[campaignId+idempotencyKey]` | diário de operações |
| `migrations` | `id` | `campaignId` | registros de migração (origem, destino, resultado) |
| `attachments` | `[campaignId+id]` | `campaignId` | retratos enviados e originais de migração |
| `kv` | `key` | — | marcadores técnicos |

`*_terms` são palavras normalizadas (minúsculas, sem acento) do título, texto, etiquetas e local;
`*_ents` são entidades citadas; `*_tags` são etiquetas. São recalculados a cada gravação e nunca
exportados (a importação reconstrói).

## 3. `CampaignMeta` (resumo)

`id`, `name`, `lifecycle` (`active` | `archived` | `damaged`), `ended`, protagonista (id, nome,
retrato, casa, idade, rank, soma de atributos), `eraLabel`, `startDate`, `currentDate`,
`createdAt`/`updatedAt`/`lastSavedAt`, `playTimeMs` (tempo com a aba visível), `chapters`,
`versions`, `integrity` (`ok` | `warning` | `damaged` | `unknown`), `revision`, `memorySeq`,
`policy` (modo, salvamentos manuais, limite e uso de restaurações, ramificações, retenção),
`branch` (origem, se for ramificação) e `sizeBytes`.

## 4. `Checkpoint`

`id`, `kind`, `name`, `description`, `pinned`, `createdAt`, data e minuto do mundo, capítulo,
protagonista, rank, local, `versions`, `revision`, `memorySeq`, `checksum`, `encoding`
(`json` | `gzip`), `sizeBytes` e contagens por tabela. O instantâneo contém estado, registros,
capítulos e alterações da campanha naquele momento.

## 5. `MemoryEntry`

Ver `docs/MEMORY_SYSTEM.md` §1. Campos comuns + `data` discriminado por `kind`:

| `kind` | Campos principais de `data` |
|---|---|
| `memory` | dono, tipo, grau de verdade, confiança, acesso (guardada, acessível, enfraquecida, esquecida, alterada, recuperada) |
| `knowledge` | quem sabe, sobre o quê, como soube, de quem, crença |
| `fact` | entidade, propriedade, valor, validade (`validFrom`/`validTo`), estado, exclusivo |
| `event` | categoria, fim, contagem agregada, marco, versão das regras |
| `decision` | situação, participantes, opções, escolha, ação livre, resultado, consequências pendentes, estado |
| `consequence` | tipo, condição, prazo, estado, conhecida pelo protagonista |
| `promise` | autor, destinatário, conteúdo, contexto, condições, prazo, estado, testemunhas, resolução com evidência |
| `objective` | dono, horizonte, estado, definido por (jogador/criação/motor) |
| `journal` | tipo (automático, narrativo, nota do jogador, nota do personagem, relatório), corpo, edições |
| `chapter` | número, arco, fim, locais, personagens, resumo estruturado, estado, `demo`, tamanho do texto |
| `arc` | fim, capítulos, estado, resumo |
| `summary` | nível, fim, pai/filhos, destaques, decisões, promessas, projetos, descobertas, agregados, `generator: 'rules'` |
| `person` | personagem, nome conhecido, apelidos, primeiro/último encontro, locais, informações conhecidas |
| `item` | origem, dono, transferências, destruição |
| `achievement` | conquista derivada de acontecimento confirmado |
| `relationship-event` | dois personagens, tipo (primeiro encontro, amizade, conflito, reconciliação, promessa, …) |

## 6. Arquivo de exportação `wwrpg-campaign` v1

```jsonc
{
  "format": "wwrpg-campaign",
  "formatVersion": 1,
  "exportedAt": "ISO",
  "app": { "name": "Wizarding World RPG", "version": "0.5.0" },
  "manifest": { "campaignId", "name", "protagonistName", "worldDate", "versions", "counts", "includes", "notice" },
  "data": {
    "meta": CampaignMeta,
    "snapshot": { "state", "entries", "bodies", "changes" },
    "checkpoints": [{ "header", "encoding": "json" | "gzip-base64", "data" }],   // opcional
    "attachments": [{ "id", "type", "base64", "role" }]                           // opcional
  },
  "integrity": { "algorithm": "cyrb53", "checksum", "note" }
}
```

O arquivo pode ser gzip inteiro (`.wwrpg.json.gz`). A soma detecta corrupção acidental, não
adulteração intencional. Limites de importação em `ImportLimits` (`data/rules/memoryRules.ts`).

## 7. Migrações de campanha

| De | Para | O que muda |
|---|---|---|
| v1 (etapa 2) | v2 (etapa 3) | cria `state.mechanics` a partir dos valores da criação; talentos `pending-stage-3` → estruturados |
| v2 (etapa 3) | v3 (etapa 4) | cria `state.time` com o relógio na data do mundo (8h) e só necessidades básicas |
| localStorage | IndexedDB (etapa 5) | envelope migrado + original como anexo + registro em `migrations` |

Versões futuras ou desconhecidas são recusadas sem alterar nada.
