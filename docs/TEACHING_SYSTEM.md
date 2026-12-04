# Professores e ensino (etapa 10)

Arquivo: `data/school/teaching.ts` (18 perfis ligados aos ids da biblioteca canônica + perfil genérico).

## O perfil muda a aula de verdade

| Campo | Efeito |
|---|---|
| `methods` | o que acontece em sala (demonstração, exposição, ditado, prática orientada, exercícios…) |
| `quality` | vira a qualidade do treino da etapa 3 na rotina de aula |
| `practiceAllowed` | parcela da prática da disciplina que o professor permite; abaixo de um limite, a rotina vira `study-<disciplina>` (aula quase só teórica) |
| `strictness`, `fairness`, `favors` | rigor das notas e favoritismo de casa nos pontos |
| `awards`, `deducts` | chance relativa de dar ou tirar pontos numa aula |
| `newtRequirement` | nota mínima de N.O.M. para a turma de N.I.E.M. |
| `availability` | chance de aceitar orientação individual (`ask-teacher-help`) |

Os números são **estimativas de design** a partir do retrato dos livros (não dados oficiais). Falas são
originais e curtas, usadas pelo narrador nas cenas de aula.

## Quem ensina quando

`institutionAt` decide quem ocupa cada cadeira na data (ver `HOGWARTS_SYSTEM.md`). A aba Professores
mostra o professor atual de cada disciplina e faixas qualitativas do perfil (nunca os números crus).

## Orientação individual

`ask-teacher-help` marca um compromisso real com o professor (próximo dia útil), sujeito à disponibilidade
dele; o ganho vem do treino executado pelo tempo.
