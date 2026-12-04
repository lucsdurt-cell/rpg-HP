# Esquema dos acontecimentos históricos (etapa 8)

## Definição (`src/types/history.ts`, `HistoricalEventDefinition`)

| Campo | Uso |
|-------|-----|
| `id` | `hist.slug`, estável |
| `name`, `summary`, `publicSummary` | Textos originais. `publicSummary` é o que um bruxo comum sabe |
| `category`, `period`, `importance` (escala), `visibility` (`public`/`local`/`secret`) | Classificação |
| `window` `{earliest, latest, precision}` | Janela de referência; a precisão limita a data exibida |
| `end` | Acontecimentos longos (`in-progress` até o fim) |
| `participants` `{id, role, physical}` | Pessoas acompanhadas ou instituições `inst.*` |
| `causes` | Acontecimentos-causa (memória causal e desempate) |
| `conditions`, `blockers` | Árvores `all`/`any`/`not`/`atLeast` de átomos |
| `consequences` | `{id, text, scale, delay?, when?, effects, visibility}` |
| `alternatives` | Desfechos `{id, label, summary, conditions, consequences, news?, status}` |
| `roll`, `variance` | Sorteio do desfecho (`roll`) ou variação natural no modo dinâmico |
| `recurrence` | `{everyYears, maxOccurrences}` |
| `news` | `{channel, headline, text}`; canais `prophet`, `school`, `letter`, `rumor`, `official` |
| `source`, `continuity`, `implementation` | Proveniência (`books`, `supplement`, `rpg-original`) |
| `priority`, `resolution`, `prepareDays`, `loreId`, `locationId` | Desempate, granularidade, ligação com a lore |

Átomos: `alive`, `dead`, `exists`, `person` (situação legal e local), `fact` (`eq`, `ne`, `in`,
`gte`, `lte`), `artifact` (estado e dono), `event` (estados e desfechos), `knows` (quem, chave,
crença mínima), `goal`, `date`, `self` (onde o protagonista está). Cada átomo declara o tipo de
dependência (`participant`, `resource`, `knowledge`, `temporal`…).

Efeitos: `fact`, `person` (morte, situação legal, local — nunca ressurreição), `artifact`, `goal`,
`knowledge`.

## Estado da campanha (`src/services/validation/historySchemas.ts`)

`historyStateSchema` (versão 1): `config`, `initializedAt`, `evaluatedUntil`, `backlog`, `events`,
`people`, `artifacts`, `facts`, `goals`, `knowledge`, `records`, `news`, `pending`, `queue`,
`divergences`, `interventions`, `initialAlterations`, `lastChange`, `processed`, `seq`.
Limites validados: 8000 registros e conhecimentos, 600 notícias, 2000 pendências e divergências.

Comandos: `historyCommandSchema` (ver `CAUSALITY_ENGINE.md`).

## Validação das definições

`engine/history/validate.ts` confere ids repetidos, pessoas/objetos/objetivos/acontecimentos
inexistentes, lugares e verbetes fora da biblioteca, janelas invertidas, causas circulares,
alternativas repetidas e efeitos que ressuscitam. A biblioteca atual passa sem nenhuma pendência.
