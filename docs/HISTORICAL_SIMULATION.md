# Simulação histórica (etapa 8)

## Sincronização

`syncHistory(estado, {now, seed, self})` avalia tudo o que vence até `now` (o minuto do relógio da
etapa 4) e devolve um novo estado; a entrada nunca é alterada. Chamar de novo com o mesmo `now`
devolve o mesmo objeto. A loja chama a sincronização depois de turnos, continuações, treino ou
descanso diretos e no fim de cada avanço de tempo (uma vez, não a cada ponto de controle).
Campanhas sem `state.history` ganham a camada na primeira sincronização.

## Limites (`data/rules/historyRules.ts`, versão 0.8.0-1)

| Parâmetro | Valor | Efeito |
|-----------|------:|--------|
| `maxStepsPerSync` | 3000 | Passos por sincronização; o excedente fica para a próxima (`backlog`), nada é descartado |
| `maxQueuePerStep` | 200 | Reavaliações por instante (protege de cascatas) |
| `maxRecords` / `maxKnowledge` | 7000 | Acima disso, só registros comuns da Copa são resumidos |
| `maxNews` | 500 | Notícias já contadas saem primeiro |
| `maxProcessed` | 600 | Operações lembradas para idempotência |
| `newsPerPassage` | 2 | Notícias contadas por continuação |

## Desempenho medido (esta máquina, 04/12/2026, `historyPerformance.test.ts`)

- Um ano (1991→1992): 0,9 ms.
- Um século (1991→2091) de uma vez: 3,8 ms; em 100 passos anuais: 30,6 ms.
- Estado depois de um século: 95 registros, 42 notícias, 85,1 KiB em JSON.

Os números variam com a máquina e com a carga dos testes; servem de ordem de grandeza.

## Persistência e recuperação

O estado histórico grava junto da campanha, na mesma transação, com revisão esperada (etapa 5).
Uma falha da sincronização nunca impede salvar o resto: a história é refeita na próxima vez a partir
do estado salvo, de forma determinística.
