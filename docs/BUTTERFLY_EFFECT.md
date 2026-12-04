# Efeito borboleta (etapa 8)

Uma mudança só se propaga pelas dependências declaradas. Mudanças pequenas ficam pequenas: observar
um rato muda apenas o que o protagonista suspeita; nada mais é reavaliado de forma diferente.

## Proporcionalidade

- Escalas: individual, entre pessoas, local, institucional, nacional, internacional, histórica.
- Acontecimentos originais têm teto de escala por origem (`HistoryRules.originalScaleCap`): IA até
  "entre pessoas", jogador e narrativa até "local".
- Intervenções têm testes de dificuldade proporcional (fácil 3, moderada 6, difícil 12) com os
  atributos efetivos do protagonista.

## Exemplos verificados (`src/tests/historyTimeline.test.ts`)

- **Sirius inocentado:** observar o rato (sucesso) → contar a um professor (sucesso) → Dumbledore
  suspeita → investigação (sorteio 70 %) → Pettigrew capturado → Sirius inocentado e solto. Em
  cascata: sem fuga de Azkaban, sem dementadores, Pettigrew não encontra Voldemort, não há corpo
  rudimentar, impostor, armadilha da taça nem retorno; Cedrico, Sirius, Dumbledore, Fred, Lupin,
  Tonks e Snape continuam com vida; o objetivo de retorno de Voldemort continua ativo.
- **O rato foge** (outro resultado do sorteio): Pettigrew some sabendo que foi descoberto; a história
  segue outro caminho, sem forçar nem impedir à força o cânone.
- **Diário destruído em 1992:** não há diário plantado nem Câmara aberta; nada recria o objeto.
- **Cedrico avisado:** não vai junto ao cemitério e sobrevive; o retorno de Voldemort ainda acontece.
- **Dumbledore morto em 1993:** tudo o que depende dele fica inviável; ele não volta.
- **Sirius julgado em 1981 (alteração inicial):** começa livre e a fuga nunca acontece.
