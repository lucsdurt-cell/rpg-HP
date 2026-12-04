# Diretrizes de narrativa literária (etapa 7.2)

Valem para o narrador local (textos em `data/narrative/*`) e para o WebLLM
(`masterInstructions.ts`, versão 0.7.2-1, `PASSAGE_TASK`).

## Texto

- Prosa corrida em português brasileiro, terceira pessoa ou segunda conforme a preferência.
- Diálogos com travessão e o nome de quem fala (nunca identificar só por cor).
- Mostrar o lugar, o tempo e as pessoas presentes; não descrever de novo o que já foi descrito
  (lista "não repetir" no contexto).
- NPCs genéricos com linguagem neutra em gênero.
- Nada de números de mecânica no meio da prosa: resultados aparecem como acontecimento, e o
  relatório mecânico fica recolhido (`reports: milestones`).

## O que o narrador nunca faz

- Decidir pelo protagonista, falar por ele ou inventar o que ele sente.
- Inventar resultados, recompensas, mortes, segredos revelados ou acontecimentos que o motor não
  registrou.
- Resolver uma decisão pendente.
- Emitir raciocínio (`<think>`), marcação ou instruções; `cleanModelText` remove o que sobrar.

## Validação do texto de IA

`checkPassageText` (`engine/narrative/passageText.ts`) recusa texto curto ou longo demais para a
cena, com repetição excessiva, com números ou regras do motor expostos, ou que cite uma casa antes
da Seleção. A reescrita de passagens só troca a leitura da cena (nunca o estado mecânico); qualquer
falha mantém o texto local. Turnos reescritos continuam passando pelo `checkNarration` da etapa 6.

## Extensão

`LengthTargets` (`narrativeRules.ts`) são metas, não limites: cenas simples não são esticadas.
"Literário" e "Épico" só são atingidos com o WebLLM; o narrador local escreve trechos menores.
