# Métodos e planos de estudo (etapa 10)

## Planos de estudo

`create-study-plan` cria uma rotina real (`study-<disciplina>` ou `practice-<disciplina>`) com dias e
horário. Alvos:

| Alvo | O que estuda |
|---|---|
| `current` | a unidade que o professor está dando |
| `catch-up` | unidades com lacuna (faltas) |
| `review` | revisão espaçada das unidades já vistas |
| `advanced` | próxima unidade ainda não dada (exige pré-requisitos) |
| `unit` | uma unidade escolhida |

Planos podem ser pausados, retomados ou encerrados (`set-study-plan`); encerrar não apaga a rotina.

## Métodos personalizados

`define-method` registra um método com 1–12 etapas (atividades do catálogo da etapa 4). Métodos valem
pelas etapas, nunca pelo nome.

## Ações escritas

No modo narrativo, frases como "estudar todas as matérias hoje à noite", "pedir ajuda ao professor X",
"criar uma rotina de estudo de Poções", "passar a tarde com os amigos" ou "estudar até a prova" são
reconhecidas por `engine/school/intent.ts` e resolvidas pelos motores; se faltar informação (disciplina,
professor, choque com aula), o mestre pede esclarecimento em vez de inventar.

## Deveres

Deveres semanais por disciplina (30 min + 10 min por ano). O progresso vem só de minutos de estudo da
disciplina registrados pelo motor; sem estudo, ficam "não entregues".
