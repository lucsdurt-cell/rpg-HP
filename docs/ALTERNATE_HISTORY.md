# História alternativa e modos (etapa 8)

## Modos (`history.config.mode`)

| Modo | Padrão de | Comportamento |
|------|-----------|---------------|
| `strict` | fidelidade "estrita" | O mundo segue os livros; intervenções e alterações iniciais são recusadas |
| `dynamic` | "equilibrada" | Livros como tendência, com variação natural em acontecimentos incertos |
| `alternate` | "flexível" | Igual ao dinâmico, pensado para começar com alterações iniciais |
| `sandbox` | "sandbox" | Passado de referência reproduzido; o cânone posterior ao início não é agendado |
| `custom` | — | Opções ajustadas pelo jogador |

O modo inicial vem da fidelidade ao cânone escolhida na criação. Modo e conhecimento prévio só
mudam antes de qualquer acontecimento vivido (Linha do tempo → Configuração); depois disso, ficam
fixos para não reescrever o passado. Comparação, variação natural e acontecimentos originais podem
ser ligados e desligados a qualquer momento.

## Alterações iniciais (`INITIAL_ALTERATIONS`)

- Sirius Black teve julgamento em 1981.
- A Pedra Filosofal foi destruída antes de 1991.
- O diário de Riddle foi destruído antes de 1991.
- Régulo Black sobreviveu à caverna.

São validadas pelo motor: a data precisa ser anterior ao início da campanha, ids desconhecidos e
combinações incompatíveis são recusados. São aplicadas na data delas, intercaladas com o cânone,
e registradas como divergência `initial`.
