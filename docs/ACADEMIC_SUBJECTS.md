# Disciplinas (etapa 10)

Arquivo: `data/school/subjects.ts`. 13 disciplinas:

| Grupo | Disciplinas | Anos |
|---|---|---|
| Núcleo | Transfiguração, Feitiços, Poções, Defesa Contra as Artes das Trevas, Herbologia, História da Magia, Astronomia | 1º–7º |
| Introdutória | Aulas de voo | 1º (até as férias de Natal) |
| Optativas | Aritmancia, Estudo das Runas Antigas, Adivinhação, Trato das Criaturas Mágicas, Estudo dos Trouxas | 3º–7º |

Cada disciplina define: área de conhecimento da etapa 3, sala, parcela teórica/prática, atributos
relacionados (com teto nas provas), formas de avaliação e referências (marcadas como explícitas, inferência
ou design).

## Optativas

Escolha mínima de duas no 3º ano (aba Disciplinas, comando `choose-electives`). Optativas do mesmo bloco
têm **choque de horário**; sem Vira-Tempo, o jogo recusa a combinação e explica o choque.

## N.I.E.M.

No 6º e 7º anos o estudante só continua nas disciplinas em que tirou no N.O.M. a nota exigida pelo
professor da época (`newtRequirement`, geralmente E ou O).

## Compatibilidade com os NPCs

O conhecimento dos NPCs continua nos assuntos da etapa 9 (`feiticos`, `pocoes`…); o mapa
`NPC_KNOWLEDGE_SLUG` liga cada disciplina ao assunto antigo, sem migrar saves.
