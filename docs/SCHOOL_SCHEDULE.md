# Grade horária (etapa 10)

Código: `engine/school/timetable.ts` (determinístico por ano letivo, com cache).

- **Seis períodos diurnos** de 60 min, segunda a sexta (9h, 10h10, 11h20, 13h30, 14h40, 15h50).
- Cada disciplina tem **duas sessões por semana** por turma.
- **Turmas por pares de casas**, em blocos; os pares variam por disciplina e ano. No 6º/7º ano as turmas de
  N.I.E.M. têm composição própria (`NEWT_PAIRS`).
- **Astronomia** à noite (22h30, 70 min), sem cruzar a meia-noite.
- **Voo** só no 1º ano, até as férias de Natal.
- **Optativas** em blocos: optativas do mesmo bloco chocam; `conflictsAmong` lista os choques.
- Nenhuma turma tem dois compromissos ao mesmo tempo (teste de aceitação).

## Rotinas

Cada disciplina matriculada vira uma rotina permanente (`class-<disciplina>`), com os horários reais e a
qualidade do professor. A escola só pausa/retoma rotinas que ela mesma pausou (`marks['paused:<id>']`) e
nunca apaga rotinas.

## NPCs estudantes

`npcClassSubjects` dá as aulas de um NPC naquele meio-dia pela mesma grade (ano e casa). Um dia
representativo de avanço longo usa as aulas da semana inteira.
