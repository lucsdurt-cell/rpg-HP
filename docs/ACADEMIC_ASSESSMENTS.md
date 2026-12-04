# Avaliações (etapa 10)

Código: `engine/school/assessment.ts`.

## Pontuação explicável

Cada componente (teórico ou prático) tem pontuação 0–1,5 com fatores visíveis na aba Avaliações:

| Fator | Peso |
|---|---|
| Domínio das unidades do ano (teoria OU prática) | 0,70 |
| Experiência (horas reais / horas esperadas) | 0,08 |
| Atributos da disciplina | 0,12, com teto 0,15 |
| Preparação (estudo real nas 4 semanas anteriores) | 0,10 |
| Fadiga no dia | até −0,15 |
| Variação do dia (sorteio pela semente) | ±0,06 |

## Conceitos

| Conceito | Pontuação mínima | Aprova |
|---|---|---|
| O — Ótimo | 1,1 | sim |
| E — Excede Expectativas | 0,9 | sim |
| A — Aceitável | 0,7 | sim |
| P — Péssimo | 0,5 | não |
| D — Deplorável | 0,3 | não |
| T — Trasgo | 0 | não |

A nota final do ano combina os componentes. Provas só aparecem depois de marcadas; notas dos colegas
nunca aparecem na interface.

## Boletins

Nos marcos do ano (ou semanal, pela configuração `academicReports`) com frequência, deveres, unidades com
lacuna e comentários do professor.
