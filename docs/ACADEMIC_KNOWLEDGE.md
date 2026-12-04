# Conhecimento acadêmico por unidade (etapa 10)

Código: `engine/school/learning.ts`.

## Distribuição exata

O motor da etapa 3 registra o ganho real em `kn:<área>:hogwarts-<disciplina>`. A cada sincronização a
escola pega a diferença desde a última vez e a **distribui** pelas unidades tocadas no trecho
(proporcional às horas): aulas assistidas vão para as unidades que o professor estava dando; estudo
dirigido vai para a unidade escolhida no plano. A soma distribuída é exatamente o ganho real (teste de
aceitação confere).

## Estados

Teoria e prática são frações separadas da exigência da unidade:

| Estado | Condição |
|---|---|
| Desconhecido | nada |
| Introduzido | ≥ 5 % |
| Compreendido | teoria ≥ 50 % |
| Praticado | prática ≥ 50 % |
| Proficiente | teoria e prática ≥ 100 % |
| Avançado | teoria e prática ≥ 180 % |

Quem só lê fica "compreendido" e vai mal na prova prática; quem só pratica, o contrário.

## Faltas

Aula não assistida conta `missed` na unidade. O conteúdo fica "perdido" até ser recuperado por estudo
(plano `catch-up`), e o boletim mostra as unidades com lacuna.
