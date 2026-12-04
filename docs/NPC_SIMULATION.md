# Simulação adaptativa (etapa 9)

| Nível | Limite | Relevância | O que roda |
|---|---|---|---|
| detalhado | 40 | ≥ 60 | decisões por período, interações, emoções, memória |
| intermediário | 400 | ≥ 25 | decisões e interações com orçamento menor |
| agregado | coortes `casa:ano` | — | só contagem (sem instâncias individuais) |
| inativo | mortos | — | nada |

A relevância sobe com relação com o protagonista, mesma casa/ano, escola e professores.

## Modos de tempo

- **Diário** (até 21 dias por sincronização): três períodos por dia.
- **Semanal** (intervalos maiores): um dia útil representativo (peso 5) e um de fim de semana (peso 2);
  a progressão é aplicada a cada 4 semanas pela curva exata do motor. Até 3660 dias por chamada; o
  excedente fica marcado como pendente (`backlog`) e continua na próxima.

## Medições reais (Node/Vitest, sintético; não é navegador)

| Cenário | Tempo |
|---|---|
| 100 NPCs sintéticos, 7 dias | 316–505 ms |
| 1000 NPCs sintéticos, 7 dias | 263–481 ms |
| 10 000 NPCs sintéticos, 7 dias | 371–435 ms (12,2 MB de estado) |
| Campanha de Nico, 1 ano | 697–867 ms; 241 KB |
| Campanha de Nico, 10 anos | 4,1–5,6 s; estado estabiliza em ~758 KB |

O detalhamento fica limitado (8 detalhados nos testes sintéticos) e o custo cresce pouco com a
população porque só os níveis detalhado/intermediário são processados individualmente.
