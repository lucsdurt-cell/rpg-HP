# Disciplina escolar (etapa 10)

Código: `engine/school/discipline.ts`; regulamento em `data/school/regulations.ts` (16 regras, gravidade 1–5,
algumas só em certas épocas).

## Descoberta

Uma transgressão (`commit-violation`) só é **descoberta** por sorteio determinístico que considera:
gravidade (chance-base 15 %–65 %), testemunhas no lugar (+25 %) e cuidado declarado (furtividade reduz até
metade). Infrações não descobertas ficam só na memória do protagonista; nada as revela depois.

## Consequências proporcionais

| Gravidade efetiva | Pontos | Outros |
|---|---|---|
| 1 | −5 | só pontos |
| 2 | −10 | detenção (compromisso real na agenda) |
| 3 | −20 | detenção, advertência e carta para a família |
| 4 | −50 | idem |
| 5 | −100 | idem |

Reincidência (duas ou mais infrações já descobertas) sobe a gravidade efetiva em 1.
Três advertências levam a período de prova (`probation`). **Suspensão e expulsão nunca são automáticas**
(decisão da direção, fora do motor).

## Lugares secretos

`explore` registra lugares descobertos; lugares secretos só aparecem depois de descobertos.
