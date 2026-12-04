# Clubes (etapa 10)

Dados em `data/school/life.ts` (8 clubes). Cada clube tem dia, horário, atividade do catálogo da etapa 4
e forma de entrada:

| Entrada | Como funciona |
|---|---|
| aberta | `join-club` cria a rotina semanal |
| convite | só por convite (ex.: jantares de um professor em 1996–97) |
| secreta | o clube não aparece para quem não é membro; existe só se a história da campanha o produzir |
| seleção | time de quadribol: **indisponível nesta etapa** (etapa 14), mostrado como contrato |

Clubes canônicos existem só nos anos em que existiram. `create-club` cria um clube do jogador com
patrocinador, objetivo e horário. Sair de um clube pausa a rotina (não apaga).
