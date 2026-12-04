# Simulação escolar (etapa 10)

Código: `engine/school/simulate.ts`, `context.ts`, `advance.ts`.

## Sincronização

`syncCampaignSchool(c)` roda depois de `syncHistory` e `syncCampaignSocial` (`withHistory` na loja, na
passagem e nos testes). Idempotente: sem tempo novo, devolve a mesma campanha. Campanhas antigas ganham
`state.school` na primeira sincronização, na data atual (sem migração, sem passado inventado).

Por dia letivo: frequência (aulas realizadas × assistidas), distribuição do ganho, deveres, pontos
agregados semanais, eventos datados, provas no calendário. Nos marcos: boletins, provas, N.O.M./N.I.E.M.,
cartas, Taça e notas dos NPCs estudantes.

## Efeitos na agenda

Provas e detenções viram compromissos reais por `executeTimeCommand` (origem `engine`). Rotinas de aula
são reconciliadas com a matrícula (cria, atualiza, pausa; nunca apaga).

## Narrativa

- Cenas de aula usam a disciplina e o professor reais da grade (`schoolClassFor`) e passam o tempo pelas
  rotinas: a aula da cena é a mesma da frequência.
- Esperas que cobrem uma aula também passam pelas rotinas (`classDuring`).
- Ações escritas escolares: `engine/school/intent.ts` (ver `STUDY_METHODS.md`).

## NPCs

Colegas vêm da vida social (etapa 9). A aula de cada NPC estudante segue a mesma grade (ano e casa); o
ganho vai para os mesmos assuntos de antes. Ao fim do ano, cada NPC estudante recebe notas pelo mesmo
cálculo, a partir do conhecimento acumulado desde o início da escola na campanha. Notas dos colegas
nunca aparecem na interface.

## Configuração

Aba Configuração (`set-config`): simulação, progressão acadêmica, educação independente dos NPCs,
calendário, frequência, aulas automáticas, estudo avançado, pontos, Taça, clubes, boletins e resolução.

## Desempenho (medição sintética em Node, ver `TESTS.md`)

Avanço de uma semana ~50 ms; ano letivo com vida social ~1,1 s; sete anos (sem vida social) ~1,5 s com
estado final de ~185 KB.
