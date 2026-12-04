# Motor de decisão (etapa 9)

Decisão por **utilidade** (`engine/npc/decision.ts`). Para cada atividade permitida (idade, papel,
lugar, escola/férias), a pontuação soma sete partes com pesos documentados:

| Parte | Peso | O que mede |
|---|---|---|
| objetivo | 0,28 | a atividade avança um objetivo ativo |
| personalidade | 0,22 | afinidade dos traços e valores com a atividade |
| necessidades | 0,20 | quanto atende necessidades altas |
| relações | 0,10 | atração do lugar pelas pessoas de que gosta |
| oportunidade | 0,08 | contexto (provas, período) |
| urgência | 0,07 | prazos de objetivos |
| risco | 0,05 | aversão a risco pela prudência |

A maior nota **não é garantia**: as 3 melhores dentro de uma margem de 0,12 entram num sorteio
determinístico ponderado (`hashRoll`). Cada decisão guarda uma explicação curta ("pesaram mais:
objetivo e necessidades"), visível só com a opção de conhecimento privado.

Medido: 1000 decisões de Hermione em 17–26 ms (Node, ver `docs/TESTS.md`).
