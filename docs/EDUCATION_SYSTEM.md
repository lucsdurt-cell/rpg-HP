# Sistema educacional (etapa 10)

Visão geral de como a vida acadêmica funciona. Detalhes por tema nos guias ligados no fim.

## Fonte de verdade

- **Conhecimento:** só o motor de progressão (etapa 3). Aulas, estudo e prática são atividades executadas
  pelo tempo (etapa 4); o ganho real fica nos registros de conhecimento do personagem.
- **Escola:** `state.school` (opcional, `SCHOOL_SCHEMA_VERSION = 1`) guarda matrícula, anos letivos, unidades
  do currículo tocadas, avaliações, deveres, pontos, disciplina, biblioteca, clubes, cartas e boletins.
- **Relógio:** nenhum. A escola é avaliada até `state.time.clock.now` por `syncCampaignSchool`, depois da
  linha temporal e da vida social (`withHistory` na loja).

## Ciclo de uma semana

1. A matrícula gera **rotinas permanentes** de aula (uma por disciplina, com os horários reais da grade).
2. O motor do tempo executa as rotinas: cada aula assistida vira treino real; aula perdida é falta.
3. A escola distribui o ganho real pelas **unidades** que o professor estava dando naquele trecho.
4. Deveres semanais avançam com minutos de estudo registrados; vencem em 7 dias.
5. Pontos das casas entram como lançamentos agregados semanais + lançamentos individuais do protagonista.

## Ciclo do ano

- 1º de setembro: começa o ano (matrícula, optativas, rotinas, carta de boas-vindas).
- Ao longo do ano: deveres, avaliações, boletins nos marcos, eventos escolares datados.
- Junho: semana de provas na agenda (teórica de manhã, prática à tarde); N.O.M. no 5º e N.I.E.M. no 7º.
- 25 de julho: resultados por carta; Taça das Casas; notas dos colegas calculadas pelo mesmo motor.

## Regras invioláveis

- Nada cria conhecimento, nota ou ponto por texto (nem a IA, nem o narrador, nem um botão).
- Teoria ≠ prática: cada unidade mede as duas separadamente.
- Faltar não ensina; estudar recupera.
- Nenhum atributo aprova sozinho (teto na prova).
- Sem passado inventado: anos anteriores ao início da escola na campanha ficam "sem registro".

## Guias

`HOGWARTS_SYSTEM`, `ACADEMIC_CURRICULUM`, `ACADEMIC_SUBJECTS`, `ACADEMIC_KNOWLEDGE`, `TEACHING_SYSTEM`,
`SCHOOL_CALENDAR`, `SCHOOL_SCHEDULE`, `STUDY_METHODS`, `SCHOOL_LIBRARY`, `ACADEMIC_ASSESSMENTS`,
`OWLS_AND_NEWTS`, `HOUSE_POINTS`, `SCHOOL_DISCIPLINE`, `SCHOOL_CLUBS`, `SCHOOL_SIMULATION`; parâmetros em
`BALANCING.md` §17; resumo da etapa em `ETAPA_10.md`.
