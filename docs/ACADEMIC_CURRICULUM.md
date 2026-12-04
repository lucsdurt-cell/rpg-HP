# Currículo acadêmico (etapa 10)

Arquivo: `data/school/curriculum.ts` (`CURRICULUM_VERSION`).

- **222 unidades** em **75 pares disciplina/ano** (núcleo nos 7 anos, voo no 1º, optativas do 3º ao 7º).
- Cada unidade tem id estável (`<disciplina>.<ano>.<ordem>`), nome, tipo (teórica, prática, mista), número
  de aulas previstas e **pré-requisitos** (unidades anteriores da mesma disciplina e, quando faz sentido, de
  outras).
- O professor avança as unidades no ritmo das aulas dadas (`unitsCoveredBy`): quem falta perde o trecho.
- Os nomes das unidades são resumos originais do conteúdo (feitiços, poções e criaturas citados nos livros
  aparecem pelo nome da tradução brasileira, nunca com trechos do texto).

## Exigência de cada unidade

Calculada, não arbitrada: o ganho esperado de quem assiste a todas as aulas do ano (mesma curva de
rendimentos decrescentes da etapa 3, com o esforço de referência **medido** no teste
`schoolCalibration`), dividido pelas unidades do ano e multiplicado por `requirementFactor` (1,1). Só a aula,
sem estudo, fica perto da exigência ("compreendido/praticado"), não acima dela.

## Estudo antecipado

Permitido só com os pré-requisitos ao menos "compreendidos" (`canStudyUnit`) e com a opção
`advancedStudyAllowed`. Nunca concede domínio: o que valer é o que o motor registrar.
