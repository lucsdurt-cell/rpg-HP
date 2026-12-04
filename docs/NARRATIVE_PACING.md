# Ritmo narrativo e tempo transparente (etapa 7.2)

## Ritmo

`PassageRules.beatsByPace` (`data/rules/narrativeRules.ts`) limita quantos acontecimentos uma
continuação encadeia: contemplativo 2, lento 3, equilibrado 4, rápido 6, adaptativo 4. Com
"Continuar sozinho até o próximo ponto relevante" desligado, cada continuação narra um acontecimento.

## Tempo

- As escolhas não mostram duração (opção "Mostrar a duração estimada" desligada por padrão).
- O tempo passa só pelo motor temporal: `occupyWith`/`time-block` nas ações, tempo livre ou sono
  nas esperas da passagem, `advanceTime` nos avanços longos (rotinas, interrupções, relatório).
- Noite: 22:00–06:30 (`nightStart`/`nightEnd`); esperas nesse intervalo viram sono.

## Comandos naturais (`engine/narrative/timeCommands.ts`)

| Pedido | Alvo |
|---|---|
| amanhã | manhã seguinte |
| resto do dia | próximo período do dia |
| próxima semana | segunda-feira 07:00 |
| fim de semana / sábado | sábado 08:00 |
| férias (de Natal, de Páscoa, de verão) | início das férias, 08:00 (data estimada pelo calendário escolar) |
| fim do semestre / período / trimestre | fim do período letivo, 18:00 (estimada) |
| fim do ano letivo | encerramento do ano letivo |
| início do ano letivo / 1º de setembro | início do próximo ano letivo |
| próxima refeição / hora do almoço | 07:00, 12:00 ou 18:30 |
| próxima aula | 09:00 ou 13:45 do próximo dia útil |
| N minutos/horas/dias/semanas/meses/anos/décadas | duração (1–1000) |

"sem rotinas" desliga `keepRoutines`. Datas de calendário escolar são estimativas do jogo.

## Medição

Um mês de jogo (chegada até 1º/10) em 38 passagens levou 399 ms no Vitest; estado narrativo final
com 44 412 caracteres (`narrativePassage72.test.ts`, teste 53).
