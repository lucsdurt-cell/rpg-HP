# Etapa 10 — Hogwarts como instituição viva (v0.10.0)

Hogwarts deixa de ser cenário e passa a ser uma instituição que funciona sozinha: matrícula e carta
de admissão, grade horária real por ano e casa, aulas como rotinas permanentes, professores com
estilos de ensino diferentes, aprendizado por unidade do currículo (teoria ≠ prática), deveres,
provas, N.O.M.s e N.I.E.M.s, pontos das casas e Taça, disciplina, biblioteca com Seção Reservada,
clubes, cartas e boletins. Tudo é **determinístico** (semente da campanha + `hashRoll`), avaliado até
o relógio da etapa 4 (`state.time.clock.now`) e guardado no campo opcional `state.school`
(`SCHOOL_SCHEMA_VERSION = 1`).

## Princípios aplicados

- **Nada cria conhecimento.** O ganho vem do motor da etapa 3 (aulas, estudo e prática executados pelo
  tempo). A escola só DISTRIBUI o ganho real pelas unidades que o protagonista tocou e o mede contra
  a exigência de cada unidade (calculada da mesma curva de rendimentos decrescentes).
- **Faltar não ensina.** Aula não assistida (rotina pausada, choque de horário, cena por cima) é falta,
  e o conteúdo daquele trecho fica "perdido" até ser recuperado pelo estudo.
- **Nenhum atributo aprova sozinho.** A nota de uma prova é 70 % domínio da unidade; atributos têm teto.
- **O cânone é uma trajetória possível.** Professores vêm dos cargos datados da biblioteca canônica e
  são corrigidos pela linha temporal da campanha (morte de um professor → substituto genérico, nunca
  um nome inventado; Dumbledore vivo depois de junho de 1997 → continua diretor).
- **Sem passado inventado.** Campanhas antigas ganham `state.school` na primeira sincronização, na
  data atual; anos anteriores ficam "sem registro" (nenhuma nota).
- **Sem microgerenciamento obrigatório.** As aulas entram nas rotinas sozinhas; avanços longos são
  divididos nos marcos do ano letivo (maio, fim de junho, 25 de julho, 1º de setembro).
- **Pausar nunca retoma sozinho.** A escola só retoma rotinas que ela mesma pausou (`marks['paused:<id>']`).
- **O Vira-Tempo nunca é automático.** Exige pedido, notas altas e conduta limpa; sem ele, optativas
  do mesmo bloco têm choque de horário.
- **Spoilers:** a Seção Reservada não aparece sem autorização, provas só depois de marcadas, notas dos
  colegas nunca aparecem, lugares secretos só depois de descobertos.
- A IA só consulta (`AI_ALLOWED_SCHOOL_COMMANDS = ['query']`).

## Blocos

| Bloco | Conteúdo | Onde |
|---|---|---|
| 10A | Esquema `state.school` (opcional, versionado) e comandos validados por Zod | `services/validation/schoolSchemas.ts` |
| 10B | 13 disciplinas, 4 casas, 18 perfis de professores, regulamento (16 regras), 24 lugares, 30 livros, 8 clubes, carreiras | `data/school/*` |
| 10C | Currículo: 222 unidades em 75 pares disciplina/ano, com pré-requisitos | `data/school/curriculum.ts` |
| 10D | Parâmetros (`SCHOOL_RULES_VERSION = 0.10.0-1`) | `data/rules/schoolRules.ts` |
| 10E | Grade horária por blocos de pares de casas, voo no 1º ano, Astronomia à noite, optativas em bloco com choque | `engine/school/timetable.ts` |
| 10F | Instituição na data (direção, chefes de casa, professores, medidas, fechamento) | `engine/school/institution.ts` |
| 10G | Chapéu Seletor por personalidade, valores, motivações e arquétipo (sem linhagem) | `engine/school/sorting.ts`, `engine/narrative/decisions.ts` |
| 10H | Aprendizado por unidade: exigência calibrada, distribuição exata do ganho, estados | `engine/school/learning.ts` |
| 10I | Avaliações (fatores explicáveis), conceitos O/E/A/P/D/T | `engine/school/assessment.ts` |
| 10J | Pontos, livro de pontos e Taça | `engine/school/points.ts` |
| 10K | Disciplina (descoberta, testemunhas, consequências) | `engine/school/discipline.ts` |
| 10L | Biblioteca (pesquisa, empréstimos, Seção Reservada) | `engine/school/library.ts` |
| 10M | Simulação do ano letivo (frequência, deveres, provas, boletins, N.O.M./N.I.E.M., cartas, NPCs) | `engine/school/simulate.ts` |
| 10N | Ponte com a campanha (rotinas de aula, provas e detenções na agenda) e avanços em trechos | `engine/school/context.ts`, `engine/school/advance.ts`, `stores/campaignStore.ts` |
| 10O | Comandos do jogador (matrícula, optativas, Vira-Tempo, métodos, planos, biblioteca, professores, clubes, transgressões, configuração) | `engine/school/commands.ts` |
| 10P | Narrativa: cenas de aula com a grade real e o professor da época; ações escritas escolares | `engine/school/narrative.ts`, `engine/school/intent.ts`, `engine/narrative/passage.ts`, `turn.ts` |
| 10Q | Página **Hogwarts** (12 abas), testes, documentação, versão 0.10.0 | `pages/hogwarts/*`, `tests/school*` |

## Integração com as etapas anteriores

- **Etapa 3/4:** cada aula é uma rotina permanente (`class-<disciplina>` ou `study-<disciplina>` quando o
  professor quase não permite prática), executada pelo motor do tempo; provas e detenções são
  compromissos reais; planos de estudo viram rotinas `study-`/`practice-`.
- **Etapa 5:** `state.school` grava junto com a campanha (mesma transação, revisão e `operationId`).
- **Etapa 6/7.2:** a passagem sincroniza a escola; cenas de aula usam a disciplina e o professor reais e
  passam o tempo pelas rotinas (a aula da cena é a mesma da frequência); intervalos que cobrem uma aula
  também passam pelas rotinas. Ações escritas escolares são resolvidas pelos motores ou pedem
  esclarecimento (`docs/SCHOOL_SIMULATION.md`).
- **Etapa 8:** a instituição lê a linha temporal (mortes, decretos, dementadores, Câmara, Torneio,
  fechamento).
- **Etapa 9:** colegas vêm da vida social; a aula de cada NPC estudante segue a mesma grade (ano e casa);
  o conhecimento dos NPCs continua nos mesmos assuntos de antes (compatibilidade dos saves). Ao fim do
  ano, cada NPC estudante recebe notas pelo mesmo cálculo de prova, a partir do conhecimento dele.

## Limitações reais (documentadas, não escondidas)

- **Narrador procedural:** as cenas de aula reaproveitam variantes genéricas com a disciplina e uma fala
  do perfil do professor; não há cenas específicas por unidade do currículo. A IA (quando ligada) só
  reescreve o texto.
- **Sono de recuperação × Astronomia:** com dívida de sono, o motor da etapa 4 antecipa o sono e a aula
  noturna de Astronomia pode ser perdida (conta como falta). Comportamento do motor de necessidades,
  não da escola.
- **Deveres exigem estudo:** sem plano de estudo, os deveres ficam "não entregues" (o progresso dos
  deveres vem só de minutos de estudo registrados pelo motor). Um ano só de aulas fica perto da
  exigência ("compreendido/praticado"), não acima dela.
- **Sem N.I.E.M. com notas baixas:** quem tira A nos N.O.M.s pode não ter nenhuma turma de N.I.E.M. (os
  professores exigem E ou O); o 6º/7º ano fica sem disciplinas, o que é coerente com as regras mas pode
  surpreender.
- **Notas dos colegas veteranos:** contam só as unidades desde o início da escola na campanha contra todo o
  conhecimento acumulado do NPC, então veteranos tendem a notas altas; calibração fina na etapa 20.
- **Quadribol, combate, especializações, alquimia e economia** ficam para as etapas 11–16 (o time de
  quadribol aparece como "indisponível nesta etapa").
- **Desempenho no navegador** não foi medido nesta etapa (só medição sintética em Node; ver
  `docs/TESTS.md`).

## Guias

`EDUCATION_SYSTEM`, `HOGWARTS_SYSTEM`, `ACADEMIC_CURRICULUM`, `ACADEMIC_SUBJECTS`, `ACADEMIC_KNOWLEDGE`,
`TEACHING_SYSTEM`, `SCHOOL_CALENDAR`, `SCHOOL_SCHEDULE`, `STUDY_METHODS`, `SCHOOL_LIBRARY`,
`ACADEMIC_ASSESSMENTS`, `OWLS_AND_NEWTS`, `HOUSE_POINTS`, `SCHOOL_DISCIPLINE`, `SCHOOL_CLUBS`,
`SCHOOL_SIMULATION`; parâmetros em `BALANCING.md` §17.
