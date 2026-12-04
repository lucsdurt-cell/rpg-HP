# Hogwarts como instituição (etapa 10)

Código: `engine/school/institution.ts`, dados em `data/school/institution.ts`, `houses.ts`, `regulations.ts`.

## Quem ocupa cada cargo

`institutionAt(at, history, canon)` monta a escola num minuto do mundo:

- **Direção, vice-direção, chefes de casa e professores** vêm dos cargos datados da biblioteca canônica
  (etapa 7) e são corrigidos pela **linha temporal da campanha** (etapa 8).
- Quem morreu na campanha deixa o cargo; entra um **substituto genérico** ("Professor(a) substituto(a) de
  …"), nunca um nome do cânone inventado.
- Se a morte de Dumbledore não aconteceu na campanha, ele continua diretor depois de junho de 1997 (a
  sucessão canônica não é forçada).
- Com fidelidade "sandbox", só perfis genéricos.

## Situação da escola

Fatos da linha temporal ligam **medidas** (dementadores nos portões, escoltas, decretos) e o
**fechamento** da escola. Regras extraordinárias do regulamento só existem enquanto a situação existe.

## Casas

Quatro casas com sala comunal, chefe e cores (só visuais). A Seleção usa o Chapéu Seletor
(`engine/school/sorting.ts`): compatibilidade pela personalidade, valores, motivações e arquétipo; atributos
com teto; **linhagem e família nunca entram**. O sorteio final continua o da etapa 7.2 (uma única vez).

## Matrícula e carta

A carta de admissão chega aos 11 anos (data real da campanha), com lista de material
(`data/school/life.ts`). Transferência para outra escola é um contrato (`request-transfer`), e quem
estuda em outra escola vê Hogwarts como indisponível.

## Cargos estudantis

Monitoria (5º ano) e monitoria-chefe (7º ano) são escolhas da direção pela conduta e pelas notas reais do
ano anterior, com sorteio pela semente — nunca automáticas.
