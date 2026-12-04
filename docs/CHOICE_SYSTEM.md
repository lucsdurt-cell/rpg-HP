# Sistema de escolhas (etapa 6)

Arquivo principal: `src/engine/narrative/choiceGenerator.ts`. Sementes: `data/narrative/places.ts`
(`UNIVERSAL_SEEDS` + sementes do lugar + sementes do cenário inicial).

## Regras

- **Quantidade** por preferência: compacto 6, equilibrado 8, amplo 12, personalizado 3–16
  (`ChoiceCountRules`). Nunca se completa a lista com redundâncias.
- **Variedade real:** no máximo uma escolha por abordagem na primeira passada (conversar, investigar,
  observar, ajudar, provocar, humor, esperar, sair, absurdo…). Textos repetidos são descartados.
- **Sempre há uma opção passiva** (esperar, não fazer nada, ignorar).
- **Humor e escolhas incomuns** aparecem conforme a preferência de humor/variedade; nenhuma escolha é
  rotulada como "estúpida" — só etiquetas internas ocultáveis (`tags`).
- **Riscos** só quando razoavelmente conhecidos pelo personagem (`riskNote`); o modo de exibição é
  preferência do jogador.
- **Limitações honestas:** escolhas que dependem de sistemas futuros mostram a etapa (`limitation`).
- **Ordenação:** natural, por abordagem ou variada (variação determinística por hash).
- **Outras opções** gera um novo lote (`choiceBatch`) sem passar o tempo nem mudar o mundo.
- Escolhas são **estruturadas** (`actionId`, alvos, fala, duração): escolher não reinterpreta texto.

## Determinismo

As escolhas dependem só do estado (cena, lote, preferências, cenário) e de hashes; a mesma campanha
gera as mesmas escolhas. Nenhuma escolha consome os geradores persistidos.

## Etapa 7.2

- Quantidade: compacta 6, equilibrada 10, ampla 12 (padrão), estendida 15, personalizada até 20.
- Numeradas (1, 2, 3…), sem duração por padrão (`showDuration`); riscos só quando relevantes.
- Em ponto de decisão, as escolhas vêm do acontecimento e ficam fixas até a decisão (regenerar e
  "outras opções" não as trocam). Ver `MEANINGFUL_DECISIONS.md`.
