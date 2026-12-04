# Pontos das casas e Taça (etapa 10)

Código: `engine/school/points.ts`.

- O cotidiano de centenas de estudantes entra como **um lançamento agregado por casa e por semana**,
  calculado das personalidades dos professores (generosidade, rigor, favoritismo) com sorteio pela semente.
- Os pontos do protagonista são **lançamentos individuais** com autoridade e motivo (aula, conduta,
  infração descoberta).
- A **Taça** sai da soma real do ano (empate fica registrado como empate).
- Livro de pontos limitado a 400 lançamentos (`points.maxLedger`) para manter o save pequeno; os totais
  continuam exatos.
- A aba Casas mostra classificação, os lançamentos do protagonista, agregados semanais e o histórico de
  Taças. Nada concede pontos por texto.
