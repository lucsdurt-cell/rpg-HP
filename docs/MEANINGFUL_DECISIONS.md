# Decisões significativas (etapa 7.2)

Um acontecimento pode terminar em **ponto de decisão**: a passagem para, a cena ganha
`pendingDecision {prompt, critical, choiceIds, kind, beatId}` e as escolhas da decisão ficam fixas.

## Regras

- "Próximo", "Continuar", "Outras opções" e "Próxima cena" não resolvem nem trocam uma decisão
  pendente; a interface esconde/desabilita esses botões e lembra a decisão.
- O jogador decide pela escolha numerada ou por texto livre. O resultado vem do motor.
- Toda decisão resolvida vai para a memória como decisão (a Seleção com importância
  `fundamental`), na mesma transação.
- Capítulos não terminam com decisão pendente.

## A Seleção (`kind: 'sorting'`, crítica)

O jogador escolhe o que **pede** (deixar o Chapéu decidir, perguntar, pedir uma casa, pedir para não
ir a uma casa, argumentar, brincar, ficar em silêncio). Quem decide é o motor
(`engine/narrative/decisions.ts`):

- Peso de cada casa = `base` 10 + soma dos atributos efetivos afins.
- Pedido explícito multiplica o peso da casa pedida por 8; "não quero X" zera X.
- Sem pedido, a preferência declarada na criação multiplica por 2.
- Sorteio pelo gerador persistido (`narrative-resolve`); `assignedHouse` passa de `null` para a casa
  uma única vez. Marcas `sorted` e `house:<id>`.

## Decisões comuns

Sorteadas pelo motor no cotidiano: copiar o dever (chance 0,2) e o desafio da floresta no fim de
semana (0,25). Param a passagem quando "Parar em decisões comuns" está ligado; decisões críticas e
irreversíveis sempre param.
